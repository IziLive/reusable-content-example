import {
  $applyNodeReplacement,
  TextNode,
  type NodeKey,
  type SerializedTextNode,
} from '@payloadcms/richtext-lexical/lexical'

export type SerializedTooltipTextNode = Omit<SerializedTextNode, 'type' | 'version'> & {
  type: 'tooltipText'
  version: number
  tooltip: string
}

export class TooltipTextNode extends TextNode {
  __tooltip: string

  static getType(): string {
    return 'tooltipText'
  }

  static clone(node: TooltipTextNode): TooltipTextNode {
    const cloned = new TooltipTextNode(node.__text, node.__tooltip, node.__key)
    cloned.__format = node.__format
    cloned.__detail = node.__detail
    cloned.__mode = node.__mode
    cloned.__style = node.__style
    return cloned
  }

  constructor(text: string, tooltip: string, key?: NodeKey) {
    super(text, key)
    this.__tooltip = tooltip
  }

  createDOM(...args: Parameters<TextNode['createDOM']>): HTMLElement {
    const dom = super.createDOM(...args)
    dom.classList.add('tooltip-text-node')
    dom.setAttribute('data-tooltip-attached', 'true')
    return dom
  }

  getTooltip(): string {
    return this.getLatest().__tooltip
  }

  setTooltip(tooltip: string): this {
    const writable = this.getWritable()
    writable.__tooltip = tooltip
    return writable
  }

  static importJSON(serializedNode: SerializedTextNode): TooltipTextNode {
    const tooltipNode = serializedNode as SerializedTooltipTextNode
    return $createTooltipTextNode(tooltipNode.text, tooltipNode.tooltip)
      .setFormat(tooltipNode.format)
      .setDetail(tooltipNode.detail)
      .setMode(tooltipNode.mode)
      .setStyle(tooltipNode.style)
  }

  exportJSON(): SerializedTooltipTextNode {
    return {
      ...super.exportJSON(),
      type: 'tooltipText',
      tooltip: this.getTooltip(),
    }
  }
}

export function $createTooltipTextNode(text: string, tooltip: string): TooltipTextNode {
  return $applyNodeReplacement(new TooltipTextNode(text, tooltip))
}

export function $isTooltipTextNode(node: unknown): node is TooltipTextNode {
  return node instanceof TooltipTextNode
}
