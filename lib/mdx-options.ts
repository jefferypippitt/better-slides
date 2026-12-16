import type { MDXRemoteSerializeResult } from "next-mdx-remote";
import { serialize } from "next-mdx-remote/serialize";
import remarkGfm from "remark-gfm";

/** `$$…$$` marks math. Single dollars stay text, so prices like $5 are safe. */
const MATH_RE = /\$\$[\s\S]+?\$\$/;

/** A fenced code block, which loads syntax highlighting for the slide. */
const CODE_FENCE_RE = /^\s*(```|~~~)/m;

type SerializeOptions = NonNullable<Parameters<typeof serialize>[1]>;
type MdxOptions = NonNullable<SerializeOptions["mdxOptions"]>;

/** The parts of a hast (HTML syntax tree) node this file reads. */
interface HastNode {
  children?: HastNode[];
  properties?: Record<string, unknown>;
  tagName?: string;
  type: string;
  value?: string;
}

/**
 * A size at the end of an image's alt text, after a `|`:
 * `![Dish|400](…)` is 400px wide, `![Dish|60%](…)` is 60% of the slide's text
 * column and `![Dish|400x300](…)` is cropped to 400 by 300.
 */
const IMAGE_SIZE_RE = /^(.*?)\s*\|\s*(\d{1,4})(%|px)?(?:\s*x\s*(\d{1,4}))?\s*$/;
const MAX_PERCENT = 100;

function isBlankText(node: HastNode): boolean {
  return node.type === "text" && !node.value?.trim();
}

/** Moves a `|size` suffix from an img's alt into its inline style. */
function applyImageSize(node: HastNode): void {
  const alt = node.properties?.alt;
  if (node.tagName !== "img" || typeof alt !== "string") {
    return;
  }
  const match = IMAGE_SIZE_RE.exec(alt);
  if (!match) {
    return;
  }
  const [, text, width, unit, height] = match;
  const isPercent = unit === "%";
  const styles = isPercent
    ? [`width: ${Math.min(Number(width), MAX_PERCENT)}%`]
    : [`width: ${width}px`];
  if (height && !isPercent) {
    styles.push(`height: ${height}px`, "object-fit: cover");
  }
  node.properties = { ...node.properties, alt: text, style: styles.join("; ") };
}

/**
 * `![alt](src "Caption")` on its own line becomes
 * `<figure><img/><figcaption>Caption</figcaption></figure>`, the markup typeset
 * styles for captioned images. An image without a title stays a plain image.
 */
function toFigure(node: HastNode): HastNode | null {
  if (node.type !== "element" || node.tagName !== "p" || !node.children) {
    return null;
  }
  const content = node.children.filter((child) => !isBlankText(child));
  const [image] = content;
  const caption = image?.properties?.title;
  if (
    content.length !== 1 ||
    image?.tagName !== "img" ||
    typeof caption !== "string" ||
    !caption.trim()
  ) {
    return null;
  }
  const { title: _title, ...imageProperties } = image.properties ?? {};
  // A sized image sits centred above its centred caption.
  if (typeof imageProperties.style === "string") {
    imageProperties.style = `${imageProperties.style}; display: block; margin-inline: auto`;
  }
  return {
    type: "element",
    tagName: "figure",
    properties: {},
    children: [
      { ...image, properties: imageProperties },
      {
        type: "element",
        tagName: "figcaption",
        properties: {},
        children: [{ type: "text", value: caption }],
      },
    ],
  };
}

function sizeImages(node: HastNode): void {
  applyImageSize(node);
  for (const child of node.children ?? []) {
    sizeImages(child);
  }
}

function wrapFigures(node: HastNode): void {
  if (!node.children) {
    return;
  }
  node.children = node.children.map((child) => toFigure(child) ?? child);
  for (const child of node.children) {
    wrapFigures(child);
  }
}

/** Image sizes (`![alt|400](src)`) first, then captioned figures. */
function rehypeImages() {
  return (tree: HastNode) => {
    sizeImages(tree);
    wrapFigures(tree);
  };
}

/**
 * Markdown features every slide supports, on top of CommonMark and MDX:
 * GitHub Flavored Markdown (tables, ~~strikethrough~~, task lists, footnotes,
 * autolinks), captioned and sized images and, when the source uses `$$…$$`, math
 * rendered as native MathML, and syntax highlighting for fenced code blocks
 * with a language tag. A line that is only `+++` is a click step: presenting
 * reveals the next part before advancing the slide. The math and highlighting
 * plugins load only for slides that need them, since KaTeX and the grammars
 * are large.
 */
async function getMdxOptions(source: string): Promise<MdxOptions> {
  const remarkPlugins: NonNullable<MdxOptions["remarkPlugins"]> = [remarkGfm];
  const rehypePlugins: NonNullable<MdxOptions["rehypePlugins"]> = [
    rehypeImages,
  ];
  if (MATH_RE.test(source)) {
    const [{ default: remarkMath }, { default: rehypeKatex }] =
      await Promise.all([import("remark-math"), import("rehype-katex")]);
    remarkPlugins.push([remarkMath, { singleDollarTextMath: false }]);
    rehypePlugins.push([rehypeKatex, { output: "mathml" }]);
  }
  if (CODE_FENCE_RE.test(source)) {
    const [{ default: rehypeHighlight }, { all }] = await Promise.all([
      import("rehype-highlight"),
      import("lowlight"),
    ]);
    // Every highlight.js language (about 190) and its aliases, such as `ts`,
    // `sh` or `yml`. Only fences with a language tag are highlighted; an
    // unknown tag leaves the block plain.
    rehypePlugins.push([rehypeHighlight, { detect: false, languages: all }]);
  }
  return { remarkPlugins, rehypePlugins };
}

/** Compiles one slide's markdown with the deck's markdown features. */
export async function serializeSlideMdx(
  source: string
): Promise<MDXRemoteSerializeResult> {
  return serialize(source, {
    parseFrontmatter: false,
    mdxOptions: await getMdxOptions(source),
  });
}
