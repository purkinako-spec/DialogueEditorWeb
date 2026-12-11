import type { CSSProperties, ReactNode } from 'react';
import { KNOWN_COMMAND_NAMES } from './dialogueDiagnostics';

interface StyleFrame {
  tagName: string;
  style: CSSProperties;
  isBlock?: boolean;
}

const VALID_HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const VALID_NAMED_COLOR = /^[a-z]{3,20}$/i;

function sanitizeColor(raw: string): string | undefined {
  const cleaned = raw.trim().replace(/^["']|["']$/g, '');
  if (VALID_HEX_COLOR.test(cleaned) || VALID_NAMED_COLOR.test(cleaned)) {
    return cleaned;
  }
  return undefined;
}

function parseTmpSize(raw: string): string | undefined {
  const cleaned = raw.trim().replace(/^["']|["']$/g, '');
  if (/^\d+(\.\d+)?%$/.test(cleaned)) {
    return cleaned;
  }
  if (/^[+-]\d+(\.\d+)?$/.test(cleaned)) {
    const delta = Number(cleaned);
    const pct = Math.max(50, Math.min(240, Math.round(100 + delta * 3)));
    return `${pct}%`;
  }
  if (/^\d+(\.\d+)?(px|em|pt)?$/i.test(cleaned)) {
    const num = parseFloat(cleaned);
    if (cleaned.toLowerCase().endsWith('em')) {
      return `${Math.max(0.5, Math.min(2.5, num))}em`;
    }
    if (Number.isFinite(num) && num > 0) {
      const pct = Math.max(55, Math.min(220, Math.round((num / 32) * 100)));
      return `${pct}%`;
    }
  }
  return undefined;
}

function parseAlpha(raw: string): number | undefined {
  const cleaned = raw.trim().replace(/^["'#]|["']$/g, '');
  if (/^[0-9a-f]{2}$/i.test(cleaned)) {
    return Math.max(0.05, Math.min(1, parseInt(cleaned, 16) / 255));
  }
  return undefined;
}

function parseLengthOrEm(raw: string): string | undefined {
  const cleaned = raw.trim().replace(/^["']|["']$/g, '');
  if (/^-?\d+(\.\d+)?em$/i.test(cleaned)) {
    return cleaned;
  }
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return `${Number(cleaned) * 0.04}em`;
  }
  return undefined;
}

function buildStyleFrame(tagName: string, attrRaw: string): StyleFrame {
  const attr = attrRaw.trim().replace(/^["']|["']$/g, '');
  switch (tagName) {
    case 'b':
      return { tagName, style: { fontWeight: 700 } };
    case 'i':
      return { tagName, style: { fontStyle: 'italic' } };
    case 'u':
      return { tagName, style: { textDecoration: 'underline' } };
    case 's':
      return { tagName, style: { textDecoration: 'line-through' } };
    case 'uppercase':
    case 'allcaps':
      return { tagName, style: { textTransform: 'uppercase' } };
    case 'lowercase':
      return { tagName, style: { textTransform: 'lowercase' } };
    case 'smallcaps':
      return { tagName, style: { fontVariant: 'small-caps' } };
    case 'sup':
      return {
        tagName,
        style: { fontSize: '0.72em', verticalAlign: 'super' },
      };
    case 'sub':
      return {
        tagName,
        style: { fontSize: '0.72em', verticalAlign: 'sub' },
      };
    case 'color': {
      const color = sanitizeColor(attr);
      return { tagName, style: color ? { color } : {} };
    }
    case 'alpha': {
      const opacity = parseAlpha(attr);
      return { tagName, style: opacity !== undefined ? { opacity } : {} };
    }
    case 'mark': {
      const backgroundColor = sanitizeColor(attr) ?? 'rgba(250, 204, 21, 0.38)';
      return {
        tagName,
        style: {
          backgroundColor,
          padding: '0 2px',
          borderRadius: '2px',
        },
      };
    }
    case 'size': {
      const fontSize = parseTmpSize(attr);
      return { tagName, style: fontSize ? { fontSize } : {} };
    }
    case 'cspace': {
      const letterSpacing = parseLengthOrEm(attr);
      return { tagName, style: letterSpacing ? { letterSpacing } : {} };
    }
    case 'voffset': {
      const offset = parseLengthOrEm(attr);
      if (!offset) return { tagName, style: {} };
      const inverted = offset.startsWith('-') ? offset.slice(1) : `-${offset}`;
      return { tagName, style: { position: 'relative', top: inverted } };
    }
    case 'rotate': {
      const deg = Number(attr);
      if (!Number.isFinite(deg)) return { tagName, style: {} };
      return {
        tagName,
        style: {
          display: 'inline-block',
          transform: `rotate(${-deg}deg)`,
        },
      };
    }
    case 'align': {
      const lower = attr.toLowerCase();
      const textAlign =
        lower === 'center' || lower === 'right' || lower === 'left'
          ? lower
          : undefined;
      return {
        tagName,
        isBlock: true,
        style: textAlign ? { display: 'block', textAlign } : { display: 'block' },
      };
    }
    case 'nobr':
      return { tagName, style: { whiteSpace: 'nowrap' } };
    case 'link':
      return {
        tagName,
        style: {
          textDecoration: 'underline',
          textDecorationStyle: 'dotted',
        },
      };
    default:
      return { tagName, style: {} };
  }
}

function mergeFramesToStyle(frames: StyleFrame[]): CSSProperties {
  const merged: CSSProperties = {};
  const decorations: string[] = [];

  for (const frame of frames) {
    if (frame.style.textDecoration) {
      decorations.push(String(frame.style.textDecoration));
    }
    Object.assign(merged, frame.style);
  }

  if (decorations.length > 0) {
    merged.textDecoration = Array.from(new Set(decorations)).join(' ');
  }
  return merged;
}

export function renderDialoguePreviewText(text: string): ReactNode {
  if (!text) return null;

  const nodes: ReactNode[] = [];
  const styleStack: StyleFrame[] = [];
  let keyCounter = 0;

  const pushTextWithStyle = (rawText: string) => {
    if (!rawText) return;
    if (styleStack.length === 0) {
      nodes.push(rawText);
      return;
    }
    const mergedStyle = mergeFramesToStyle(styleStack);
    const hasBlock = styleStack.some((f) => f.isBlock);
    nodes.push(
      hasBlock ? (
        <span key={`rt-${keyCounter++}`} style={mergedStyle}>
          {rawText}
        </span>
      ) : (
        <span key={`rt-${keyCounter++}`} style={mergedStyle}>
          {rawText}
        </span>
      ),
    );
  };

  const tokenRegex =
    /<noparse>([\s\S]*?)<\/noparse>|(<\/?[a-zA-Z][a-zA-Z0-9-]*(?:=[^>\n]+|\s+[^>\n]+)?\s*\/?>)|(\[[^[\]\n]+\])/gi;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      pushTextWithStyle(text.slice(lastIndex, match.index));
    }

    if (match[1] !== undefined) {
      pushTextWithStyle(match[1]);
    } else if (match[2] !== undefined) {
      const fullTag = match[2];
      const tagMatch = /^<(\/?)([a-zA-Z][a-zA-Z0-9-]*)(?:=([^>]+)|\s+([^>]+))?\s*\/?>$/.exec(
        fullTag,
      );
      if (!tagMatch) {
        pushTextWithStyle(fullTag);
      } else {
        const isClosing = tagMatch[1] === '/';
        const tagName = tagMatch[2].toLowerCase();
        const attrRaw = tagMatch[3] ?? tagMatch[4] ?? '';

        if (!isClosing && tagName === 'br') {
          nodes.push(<br key={`br-${keyCounter++}`} />);
        } else if (!isClosing && tagName === 'page') {
          nodes.push(
            <span key={`pg-${keyCounter++}`} className="sim-inline-tag sim-page-break">
              改ページ
            </span>,
          );
        } else if (!isClosing && tagName === 'sprite') {
          const spriteLabel = attrRaw
            ? attrRaw.replace(/^name=/i, '').replace(/["']/g, '').trim()
            : 'icon';
          nodes.push(
            <span
              key={`sp-${keyCounter++}`}
              className="sim-inline-tag sim-sprite-chip"
              title={fullTag}
            >
              [{spriteLabel || 'sprite'}]
            </span>,
          );
        } else if (!isClosing && tagName === 'space') {
          nodes.push(
            <span
              key={`spc-${keyCounter++}`}
              style={{ display: 'inline-block', width: '1.5em' }}
            />,
          );
        } else if (isClosing) {
          for (let i = styleStack.length - 1; i >= 0; i--) {
            if (styleStack[i].tagName === tagName) {
              styleStack.splice(i, 1);
              break;
            }
          }
        } else {
          styleStack.push(buildStyleFrame(tagName, attrRaw));
        }
      }
    } else if (match[3] !== undefined) {
      const rawTag = match[3];
      const inner = rawTag.slice(1, -1).trim();
      const body = inner.startsWith('/') ? inner.slice(1).trim() : inner;
      const cmdBase = body.split(/[:\s]/)[0].trim().toLowerCase();
      const isKnownCommand = KNOWN_COMMAND_NAMES.has(cmdBase);

      nodes.push(
        <span
          key={`cmd-${keyCounter++}`}
          className={`sim-cmd-chip ${isKnownCommand ? 'is-command' : 'is-memo'}`}
          title={
            isKnownCommand
              ? `DialogueSystem コマンド: ${rawTag}`
              : `自由記述の演出メモ: ${rawTag}`
          }
        >
          {rawTag}
        </span>,
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    pushTextWithStyle(text.slice(lastIndex));
  }

  return nodes;
}
