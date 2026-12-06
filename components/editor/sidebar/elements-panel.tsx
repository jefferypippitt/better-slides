"use client";

import {
  HashIcon,
  ImageIcon,
  MinusIcon,
  QrCodeIcon,
  ShapesIcon,
  SmileyIcon,
  TextTIcon,
  TimerIcon,
  XLogoIcon,
  YoutubeLogoIcon,
} from "@phosphor-icons/react";
import {
  PanelCard,
  type PanelCardProps,
  SidePanel,
} from "@/components/editor/sidebar/panel-card";

export const ELEMENTS_PANEL_ID = "deck-elements-panel";

export interface ElementsPanelProps {
  onAddPageNumber: () => void;
  onAddTimer: () => void;
  onOpenEmoji: () => void;
  onOpenImage: () => void;
  onOpenSeparator: () => void;
  onOpenShape: () => void;
  onOpenText: () => void;
  onOpenTwitter: () => void;
  onOpenUrlQr: () => void;
  onOpenYoutube: () => void;
}

/** The elements that can be added to the slide, opened from the Elements row. */
export function ElementsPanel({
  onAddPageNumber,
  onAddTimer,
  onOpenEmoji,
  onOpenImage,
  onOpenSeparator,
  onOpenShape,
  onOpenText,
  onOpenTwitter,
  onOpenUrlQr,
  onOpenYoutube,
}: ElementsPanelProps) {
  const elements: (PanelCardProps & { onClick: () => void })[] = [
    { category: "Text", icon: TextTIcon, label: "Text", onClick: onOpenText },
    {
      category: "Media",
      icon: ImageIcon,
      label: "Image",
      onClick: onOpenImage,
    },
    {
      category: "Embed",
      icon: YoutubeLogoIcon,
      label: "YouTube",
      onClick: onOpenYoutube,
    },
    {
      category: "Embed",
      icon: XLogoIcon,
      label: "X / Twitter",
      onClick: onOpenTwitter,
    },
    {
      category: "Decor",
      icon: ShapesIcon,
      label: "Shape",
      onClick: onOpenShape,
    },
    {
      category: "Decor",
      icon: SmileyIcon,
      label: "Emoji",
      onClick: onOpenEmoji,
    },
    {
      category: "Decor",
      icon: MinusIcon,
      label: "Separator",
      onClick: onOpenSeparator,
    },
    {
      category: "Presenter",
      icon: HashIcon,
      label: "Page number",
      onClick: onAddPageNumber,
    },
    {
      category: "Presenter",
      icon: TimerIcon,
      label: "Timer",
      onClick: onAddTimer,
    },
    {
      category: "Link",
      icon: QrCodeIcon,
      label: "QR Code",
      onClick: onOpenUrlQr,
    },
  ];

  return (
    <SidePanel id={ELEMENTS_PANEL_ID} label="Elements">
      {elements.map((element) => (
        <PanelCard
          key={element.label}
          {...element}
          title={`Add ${element.label}`}
        />
      ))}
    </SidePanel>
  );
}
