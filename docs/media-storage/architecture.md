# Архитектура нового Media Storage

Статус: изолированный файловый слой, локальный адаптер, тест интеграции cloud-storage plugin, Sharp pipeline и хранилище производных вариантов реализованы. Пользователь подтвердил TypeScript без ошибок и 39/39 тестов до добавления watermark-функций; новая проверка watermark пока ожидается. Активная Media collection не подключена к новому хранилищу, production и Coolify не меняются.

## Цель

Заменить тестовое публичное хранение файлов в `public/media` на локальное постоянное хранилище вне web-root. Старые тестовые Media-записи и файлы не мигрируются: после успешного переключения они будут удалены отдельной контролируемой операцией.

## Физическая структура

Корень задаётся переменной окружения `MEDIA_STORAGE_ROOT`, в production ожидаемое значение — `/app/storage/media`.

```text
/app/storage/media/
├── originals/YYYY/MM/
├── processed/YYYY/MM/
├── watermarks/text/
├── watermarks/images/
└── cache/
```

- `originals`: неизменяемые исходники, недоступные напрямую по HTTP.
- `processed`: публичные производные файлы, созданные из оригиналов.
- `watermarks`: пользовательские ресурсы водяных знаков; также недоступны напрямую.
- `cache`: пересоздаваемые временные данные; не является источником истины.

Каталоги даты должны определяться сервером при приёме нового файла в UTC. Это правило ещё не реализовано в адаптере: сейчас он сохраняет файл по полному `storageFilePath`, который передаёт Payload/plugin. Имя файла и все сегменты пути проверяются; операции запрещают выход за пределы корня хранилища.

## Разделение ответственности

1. Payload остаётся источником метаданных, прав доступа, редакторского интерфейса и связей Media.
2. `@payloadcms/plugin-cloud-storage@4.0.0-beta.10` используется как интеграционный слой; пакет закреплён в `package.json` и `pnpm-lock.yaml`.
3. Наш файловый адаптер реализует обязательный контракт `GeneratedAdapter` версии beta.10: `handleUpload`, `handleDelete`, `deleteFile`, `copyFile`, `name` и `staticHandler`. `generateURL` не включён, поскольку выдача должна идти через контролируемый Payload route.
4. Обработку изображений выполняет существующий Sharp transformer/отдельный сервис обработки на сервере. Нельзя считать, что cloud-storage adapter автоматически разделит оригинал и производные.
5. Frontend должен получать URL производного файла через контролируемый маршрут. Текущий `ImageMedia` использует `resource.url`, поэтому переключение хранилища без проверки формирования URL не завершено.

## Жизненный цикл файла

- При загрузке исходный файл должен сохраняться в `originals/YYYY/MM` и никогда не перезаписываться обработанной версией.
- Для каждой поддерживаемой производной версии обработка всегда начинается с оригинала.
- В `processed` публикуются только полностью записанные и проверенные файлы. Сначала запись во временный файл, затем атомарное переименование в целевой путь.
- Водяной знак применяется не более одного раза к конкретной производной версии. Ключ/метаданные производной должны учитывать версию оригинала, настройки обработки и версию ресурса водяного знака.
- Изменение настроек водяного знака инвалидирует соответствующие производные и кэш; оригинал не меняется.
- GIF и видео не проходят через обычный pipeline водяного знака. Их политика выдачи определяется отдельно; до этого они должны сохранять безопасное поведение без потери данных.
- При замене или удалении Media сначала успешно фиксируется новая запись/операция, затем очищаются старые производные и оригинал согласно операциям Payload. Ошибка очистки журналируется и допускает повтор, но не должна приводить к потере нового файла.
- Незавершённые staging-файлы удаляются при rollback. Учитываются file versioning, роли `original`/`size`, `_objectKey` и fileOperations Payload.

## Публичная выдача и безопасность

- Ни `originals`, ни `watermarks`, ни `cache` не размещаются в `public`.
- Публичный маршрут принимает только известный идентификатор Media/варианта или безопасный storage key, разрешённый сервером. Нельзя напрямую доверять произвольному пути из URL.
- Проверяются MIME type, существование файла, диапазоны/условные заголовки при необходимости, и соответствие запрошенного варианта документу Media.
- Оригинал не выдаётся публичным маршрутом. Адаптер разрешает его чтение только внутренней операции Payload `transform`; обычный запрос с `isOriginal` отклоняется.
- Не отключать Payload access control ради упрощения выдачи.
- Ответы получают корректные Content-Type, Cache-Control и ETag/Last-Modified. Cache key включает ревизию оригинала и конфигурацию обработки.

## Интеграция и совместимость

- Сначала адаптер тестируется отдельно от активной коллекции Media.
- Плагин подключается только после тестов файловых операций и проверки его точного API на теге Payload `v4.0.0-beta.10`.
- Использовать composite prefixes осознанно: в beta.10 поведение `prefix` отличается в composite и non-composite режиме. Не формировать пути самостоятельно поверх уже разрешённого `storageFilePath`.
- Нельзя включать `disablePayloadAccessControl` без отдельного обоснования и проверки маршрута.
- Существующие варианты Sharp, размеры, focal point и текущие ссылки frontend должны быть учтены при переходе.

## План реализации

### Этап 1 — изолированный файловый слой и тесты (завершён; 18/18 тестов прошли)

Реализован независимый файловый слой: проверка/создание корня, безопасное разрешение путей, атомарная запись, чтение, копирование без перезаписи, удаление и обработка отсутствующих файлов. Все 18 тестов прошли, включая traversal, абсолютные пути, симлинки/выход из корня, коллизии, частичные записи и удаление. Плагин и Media пока не подключены.

### Этап 2 — адаптер Payload beta.10 (адаптер реализован; базовые проверки пройдены)

Контракт `@payloadcms/plugin-cloud-storage@4.0.0-beta.10` проверен по исходникам соответствующего тега. У `GeneratedAdapter` обязательны `copyFile`, `deleteFile`, `handleDelete`, `handleUpload`, `name` и `staticHandler`; `moveFile`, `generateURL`, `supportsTempFiles` и `onInit` опциональны. `handleUpload` получает уже разрешённый `storageFilePath`; file operations управляют staging, copy, delete и rollback. Пакет имеет peer dependencies `payload`, `react` и `react-dom`; `@payloadcms/plugin-cloud-storage@4.0.0-beta.10` добавлен в `package.json` и lock-файл.

Добавлены `src/utilities/media-storage/local-adapter.ts` и `tests/int/media-storage/local-adapter.int.spec.ts`. Адаптер сохраняет загруженные байты по готовому storage key, реализует copy/delete, разрешает путь представления по метаданным документа (основной файл, original, variant), выдаёт HTTP-ответы с MIME, ETag, Last-Modified и byte ranges. Чтение переведено на Node.js streams: тело файла не загружается целиком в память; для диапазонов открывается поток только нужного участка. ETag вычисляется по размеру и времени изменения (слабый ETag), без полного чтения файла. Добавлены защита от открытия конечного symlink через `O_NOFOLLOW` (где поддерживается) и проверка, что цель является обычным файлом. Адаптер не включает provider-direct uploads и не добавляет `moveFile`/`generateURL`; публичный URL остаётся задачей интеграции плагина и маршрута.

После добавления приватного доступа к оригиналам пользователь подтвердил локальную проверку: `pnpm exec tsc --noEmit` завершился без ошибок; файловый слой (18), адаптер (11) и два теста реального Payload file-operation manager прошли — 31/31. Обычный HTTP-запрос с `isOriginal` получает 404; внутренний запрос Payload transformer с `operation="transform"` может прочитать оригинал. Дополнительно добавлен тест, который применяет `cloudStoragePlugin` к отдельной тестовой коллекции и проверяет регистрацию адаптера, file operations, полей и static handler; он ожидает локального запуска.

### Этап 3 — проверка интеграции cloud-storage plugin (32/32 теста и TypeScript подтверждены)\n\nТест `cloud-storage-plugin.int.spec.ts` применяет `cloudStoragePlugin` к изолированной коллекции `mediaStorageTest`. Он проверяет регистрацию локального адаптера, служебных полей, file operations, `disableLocalStorage` и `staticHandler`, а также выполняет `stage/copy/delete` и проверяет чтение результата через handler. `disablePayloadAccessControl` не включён. Пользователь подтвердил успешную проверку TypeScript и 32/32 тестов. Тест не меняет активную Media, не подключается к MongoDB и не касается production.

### Этап 4 — обработка изображений

Добавлен изолированный `image-processor.ts` на Sharp. Он создаёт каждый вариант отдельным проходом непосредственно из исходного буфера, проверяет имена вариантов, размеры и качество, ограничивает декодирование 100 млн пикселей и не изменяет оригинал. Для начала поддерживаются статические JPEG, PNG, WebP и AVIF; GIF и прочие форматы намеренно отклоняются, а не преобразуются незаметно. Дата для папок вычисляется по UTC (`YYYY/MM`). Результаты возвращаются как буферы и метаданные; модуль пока не пишет файлы и не подключён к Payload/Media — это позволяет отдельно проверить обработку до внедрения жизненного цикла файлов.

Добавлен `processed-image-store.ts`: сохраняет набор вариантов под `processed/YYYY/MM/{mediaId}/{revision}/`, проверяет отсутствие существующей ревизии, использует атомарную запись `MediaFileStore` и при ошибке следующей записи удаляет уже записанные файлы текущей операции. Это отдельный storage helper; он пока не подключён к Payload hooks или публичной выдаче. Добавлены тесты на путь, запрет перезаписи и rollback при ошибке.\n\nДобавлена опциональная watermark-конфигурация в Sharp pipeline: текстовый знак или PNG/JPEG/WebP-изображение, девять позиций, прозрачность, отступы; для изображения также задаётся ширина в процентах, для текста — цвет, размер и начертание. Знак накладывается на каждый вариант после resize; оригинал не изменяется. SVG для текстового слоя экранирует пользовательский текст. Эти настройки пока доступны как серверный API, но ещё не представлены в Payload admin и не подключены к Media lifecycle. GIF/анимации намеренно не проходят этот pipeline. Следующий шаг — проверить watermark-тесты, затем вынести конфигурацию в админку и реализовать её инвалидирование.

### Этап 5 — публичная выдача и frontend

Добавить контролируемый маршрут, связать его с Media metadata и переключить `ImageMedia`/прочие места использования Media на URL производных. Проверить Next Image optimizer и прямой доступ к физическим файлам.

### Этап 6 — инфраструктура и включение

Добавить в Coolify отдельный persistent volume на `/app/storage/media`, задать `MEDIA_STORAGE_ROOT`, проверить права пользователя контейнера и резервное копирование. Включать новый storage только после staging-проверки.

### Этап 7 — очистка тестовых данных

После успешной проверки новой системы удалить тестовые Media-документы и старые тестовые файлы. Старый volume удалять только после проверки, что приложение больше не использует его и что содержимое не требуется.

## Критерии готовности

- Оригинал не доступен через публичный URL.
- Каждый публичный вариант создан из оригинала, watermark не дублируется.
- Загрузка, замена, удаление, copy/staging и rollback не оставляют потерянных или бесхозных файлов.
- Обновление настроек watermark приводит к обновлению производных и кэша.
- Существующие редакторские ссылки и все места вывода изображений работают.
- GIF/видео не повреждаются.
- Тесты проходят; production Media не переключается до отдельного подтверждения.

## Подтверждённое состояние проекта на момент проектирования

- Payload и официальные пакеты проекта закреплены на `4.0.0-beta.10`.
- В проекте уже есть `@payloadcms/transformer-sharp` и `sharp`.
- `@payloadcms/plugin-cloud-storage@4.0.0-beta.10` установлен и закреплён в `package.json` и lock-файле.
- Текущая Media collection использует `public/media`; frontend строит URL из `resource.url`.
- На данном этапе production config, Media collection, Docker/Coolify volumes и существующие файлы не изменяются.


### Этап 4a — схема настроек водяного знака в Payload Admin

Добавлены Global `media-settings` с выключенным по умолчанию глобальным водяным знаком: тип (текст/изображение), девять позиций, прозрачность, отступы, параметры текста и ширина логотипа. Добавлена отдельная коллекция `watermark-assets` для PNG/JPEG/WebP. Она не использует публичную Media и имеет authenticated CRUD/read access; файлы располагаются вне web-root в `MEDIA_STORAGE_ROOT/watermarks/images`. В production отсутствие абсолютного `MEDIA_STORAGE_ROOT` приводит к ошибке конфигурации. Это только схема админки: загрузка и чтение ассета из processing pipeline, индивидуальные исключения Media, пересборка вариантов и проверка фактического HTTP-доступа ещё не подключены. До завершения этих проверок не считать приватность файлов подтверждённой и не загружать реальные конфиденциальные ресурсы.


Для индивидуальной политики в Media добавлено поле `watermarkMode`: `inherit` (глобальная настройка), `apply` (принудительно применить) и `disable` (исключить, в том числе логотипы/иконки). На этом шаге поле только сохраняет редакторское решение; processing pipeline ещё не читает его и не меняет варианты. Итоговое правило: `disable` всегда исключает знак, `apply` включает его для конкретной записи независимо от глобального переключателя, а `inherit` следует глобальному переключателю.


### Этап 4b — разрешение политики водяного знака

Добавлен изолированный resolver `watermark-config.ts`, который переводит глобальные настройки и индивидуальный `watermarkMode` в конфигурацию Sharp pipeline. Правила проверены отдельными тестами: `inherit` следует глобальному переключателю, `apply` принудительно включает знак даже при выключенной глобальной настройке, `disable` всегда исключает знак. Для графического водяного знака resolver требует готовый непустой Buffer; загрузка ресурса должна выполняться отдельно доверенным серверным кодом с проверкой доступа. Resolver пока не подключён к lifecycle активной Media, не читает файлы watermark-assets и не перестраивает существующие варианты. Глобальный переключатель в админке переименован, чтобы не создавать впечатление, что он действует только на новые изображения.


### Этап 4c — серверное чтение приватного watermark asset

Добавлен `loadPrivateWatermarkAssetBuffer`: принимает только Payload ID и аутентифицированный `PayloadRequest`, загружает запись через `findByID` с `overrideAccess: false`, затем читает файл из `watermarks/images/` через безопасный `MediaFileStore`. Клиентский filename/storage key не принимается. Проверяются MIME PNG/JPEG/WebP, безопасное имя и лимит 5 MiB; у коллекции WatermarkAssets установлен такой же upload limit. Добавлены тесты авторизации, чтения по ID, валидации имени/MIME/размера. Это серверный helper для будущего pipeline, он пока не вызывается из Media hooks. Прямой Payload upload endpoint и фактическую выдачу файлов необходимо отдельно проверить на работающем приложении перед тем, как считать коллекцию полностью приватной.

### Request-aware watermark policy resolution

The request-aware policy helper combines a Media record's `watermarkMode`, the
global `media-settings.watermark` values, and the selected private
`watermark-assets` relationship. It loads a private image asset by Payload ID
only when the effective policy is enabled and the configured watermark type is
`image`. Text watermarks do not access the private asset collection, and
explicitly disabled/inherited-off policies do not perform asset reads.

This helper is an isolated integration boundary. It is not yet connected to
Media upload hooks, Payload's file-operation lifecycle, or public image
delivery. Runtime verification of private asset HTTP access and end-to-end
Media processing remains required before switching storage or deleting test
media.

### Payload upload transformer prototype

`media-watermark-transformer.ts` implements Payload beta.10's public
`UploadTransformer` contract without being registered in `payload.config.ts`.
It routes only supported static image MIME types in the Media collection and
applies a resolved watermark to each file passed through the upload stage.
Because the Sharp transformer builds the main file and configured variants
through the same stage pipeline, the watermark stage can process each public
representation after resizing. GIF/animated files are intentionally excluded.

When this stage changes the main file, Payload's upload output builder retains
the pre-transform upload as the `original` representation. The transformer
itself does not write files or modify storage. The resolver is injected so the
prototype can be tested independently; production registration still needs a
request-scoped resolver that reads the `media-settings` global and the private
watermark asset. Do not register it or change the current storage adapter until
the tests and resolver lifecycle have been verified.
