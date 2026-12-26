type Props = {
  title: string
  description: string
  url: string
  image?: string
}

export const OpenGraphMetadata = ({ title, description, url, image }: Props) => (
  <>
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="IziLive" />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    <meta property="og:url" content={url} />
    {image ? <meta property="og:image" content={image} /> : null}
  </>
)
