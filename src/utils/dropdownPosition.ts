export interface TriggerRectLike {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
}

export interface ViewportRectLike {
  width: number;
  height: number;
  offsetLeft?: number;
  offsetTop?: number;
  layoutHeight?: number;
}

export interface DropdownPositionInput {
  triggerRect: TriggerRectLike;
  viewport: ViewportRectLike;
  optionsCount: number;
  rtl?: boolean;
  optionHeight?: number;
  edgePadding?: number;
  gap?: number;
  maxMenuHeight?: number;
  minMenuWidth?: number;
  flipThreshold?: number;
}

export interface DropdownPositionResult {
  placement: 'bottom' | 'top';
  left: number;
  width: number;
  maxHeight: number;
  top?: number;
  bottom?: number;
}

export function computeDropdownPosition({
  triggerRect,
  viewport,
  optionsCount,
  rtl = true,
  optionHeight = 42,
  edgePadding = 8,
  gap = 8,
  maxMenuHeight = 280,
  minMenuWidth = 210,
  flipThreshold = 180,
}: DropdownPositionInput): DropdownPositionResult {
  const vpLeft = viewport.offsetLeft ?? 0;
  const vpTop = viewport.offsetTop ?? 0;
  const vpWidth = Math.max(160, viewport.width);
  const vpHeight = Math.max(200, viewport.height);
  const layoutHeight = Math.max(vpHeight, viewport.layoutHeight ?? vpHeight);

  const availableWidth = Math.max(120, vpWidth - edgePadding * 2);
  const desiredWidth = Math.max(triggerRect.width, Math.min(minMenuWidth, availableWidth));
  const width = Math.min(availableWidth, Math.max(120, desiredWidth));

  const preferredLeft = rtl ? triggerRect.right - width : triggerRect.left;
  const minLeft = vpLeft + edgePadding;
  const maxLeft = Math.max(minLeft, vpLeft + vpWidth - width - edgePadding);
  const left = Math.round(Math.min(Math.max(preferredLeft, minLeft), maxLeft));

  const spaceBelow = Math.max(0, vpTop + vpHeight - triggerRect.bottom - gap - edgePadding);
  const spaceAbove = Math.max(0, triggerRect.top - vpTop - gap - edgePadding);
  const estimatedHeight = Math.min(
    maxMenuHeight,
    Math.max(1, optionsCount) * optionHeight + 12,
  );

  const shouldFlipUp =
    spaceBelow < Math.min(estimatedHeight, flipThreshold) && spaceAbove > spaceBelow;

  if (shouldFlipUp) {
    const maxHeight = Math.round(Math.min(maxMenuHeight, Math.max(96, spaceAbove)));
    const bottom = Math.round(Math.max(edgePadding, layoutHeight - triggerRect.top + gap));
    return {
      placement: 'top',
      left,
      width: Math.round(width),
      maxHeight,
      bottom,
    };
  }

  const maxHeight = Math.round(Math.min(maxMenuHeight, Math.max(96, spaceBelow)));
  const top = Math.round(Math.max(vpTop + edgePadding, triggerRect.bottom + gap));
  return {
    placement: 'bottom',
    left,
    width: Math.round(width),
    maxHeight,
    top,
  };
}
