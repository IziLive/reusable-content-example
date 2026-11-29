import {
  $applyNodeReplacement,
  TextNode,
  type NodeKey,
  type SerializedTextNode,
} from '@payloadcms/richtext-lexical/lexical'

export type SerializedTooltipTextNode = SerializedTextNode & {
  type: 'tooltipText'
  tooltip: string
}

export class TooltipTextNode extends TextNode {
  __tooltip: string

  static getType(): string {
    return 'tooltipText'
  }

  static clone(node: TooltipTextNode): TooltipTextNode {
    return new TooltipTextNode(node.__text, node.__tooltip, node.__key)
      .setFormat(node.__format)
      .setDetail(node.__detail)
      .setMode(node.__mode)
      .setStyle(node.__style)
  }

  constructor(text: string, tooltip: string, key?: NodeKey) {
    super(text, key)
    this.__tooltip = tooltip
  }

  getTooltip(): string {
    return this.getLatest().__tooltip
  }

  setTooltip(tooltip: string): this {
    const writable = this.getWritable()
    writable.__tooltip = tooltip
    return writable
  }

  static importJSON(serializedNode: SerializedTooltipTextNode): TooltipTextNode {
    return $createTooltipTextNode(serializedNode.text, serializedNode.tooltip)
      .setFormat(serializedNode.format)
      .setDetail(serializedNode.detail)
      .setMode(serializedNode.mode)
      .setStyle(serializedNode.style)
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

export function $isTooltipTextNode(
  node: unknown,
): node is TooltipTextNode {
  return node instanceof TooltipTextNode
}
