import { scientificBlocks } from './scientific-blocks.mjs';
import { randomUUID } from 'node:crypto';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { mdxFromMarkdown } from 'mdast-util-mdx';
import { toMarkdown } from 'mdast-util-to-markdown';
import { mdxjs } from 'micromark-extension-mdxjs';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

export const blockIdPattern = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;
export const maxDocumentBytes = 2_000_000;
const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const marker = /^\/\* mysample:block ([\da-f-]+) \*\/$/;
const componentTypes = new Map(Object.entries(scientificBlocks)
  .filter(([, definition]) => definition.component)
  .map(([type, definition]) => [definition.component, type]));
const headingTypes = new Map(Object.entries(scientificBlocks)
  .filter(([, definition]) => definition.level)
  .map(([type, definition]) => [definition.level, type]));

function tree(source) {
  return fromMarkdown(source, { extensions: [mdxjs()], mdastExtensions: [mdxFromMarkdown()] });
}

function decodeNode(node) {
  if ((node.type === 'paragraph' || node.type === 'heading') && node.children.length === 1 && node.children[0].type === 'text') {
    if (node.type === 'paragraph') return { type: 'text', value: node.children[0].value };
    const type = headingTypes.get(node.depth);
    if (type) return { type, value: node.children[0].value };
  }
  if (node.type === 'code' && !node.lang && !node.meta) return { type: 'code', value: node.value };
  if (node.type !== 'mdxJsxFlowElement' || node.children.length || node.attributes.length !== 1) return null;
  const type = componentTypes.get(node.name);
  const [attribute] = node.attributes;
  if (!type || attribute.type !== 'mdxJsxAttribute' || attribute.name !== 'data' || attribute.value?.type !== 'mdxJsxAttributeValueExpression') return null;
  try {
    const data = JSON.parse(attribute.value.value);
    if (!data || Array.isArray(data) || typeof data !== 'object') return null;
    return { ...data, type };
  } catch {
    return null;
  }
}

function nativeSource(block) {
  const depth = scientificBlocks[block.type].level;
  if (block.type === 'code') return toMarkdown({ type: 'code', value: block.value }, { fences: true });
  if (block.type !== 'text' && !depth) return null;
  const children = [{ type: 'text', value: block.value }];
  return toMarkdown(depth ? { type: 'heading', depth, children } : { type: 'paragraph', children }, {
    unsafe: [{ character: '{' }, { character: '<' }],
  });
}

function sourceFor(block) {
  if (block.type === 'opaqueMdx') return block.value;
  const native = nativeSource(block);
  if (native !== null) {
    try {
      const ast = tree(native);
      if (ast.children.length === 1 && decodeNode(ast.children[0])?.value === block.value) return native.trimEnd();
    } catch {
      // Fall back to a data-only component if Markdown syntax would change the value.
    }
  }
  const { id, type, ...data } = block;
  return `<${scientificBlocks[type].component} data={${JSON.stringify(data)}} />`;
}

export function serializeSampleMdx(sample, blocks, extraMetadata = {}) {
  const metadata = {
    ...extraMetadata,
    id: sample.uid, title: sample.title, code: sample.code, group: sample.group_key,
    tag: sample.tag, lin: sample.lin, author: sample.author, labelDate: sample.label_date,
    createdAt: sample.created_at, updatedAt: sample.updated_at,
    schemaVersion: 1, parentSampleId: sample.parent_uid,
  };
  const source = `---\n${stringifyYaml(metadata)}---\n\n` + blocks.map(block =>
    `{/* mysample:block ${block.id} */}\n\n${sourceFor(block)}\n`).join('\n');
  if (Buffer.byteLength(source) > maxDocumentBytes) throw new Error('Sample MDX exceeds its storage limit');
  return source;
}

export function parseSampleMdx(source) {
  if (Buffer.byteLength(source) > maxDocumentBytes) throw new Error('Sample MDX exceeds its storage limit');
  const header = source.match(frontmatter);
  const metadata = header ? parseYaml(header[1], { version: '1.2', maxAliasCount: 0 }) : {};
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) throw new Error('Invalid sample frontmatter');
  if (metadata.schemaVersion !== undefined && metadata.schemaVersion !== 1) throw new Error('Unsupported sample MDX version');
  const body = header ? source.slice(header[0].length) : source;
  const blocks = [];
  const ids = new Set();
  let id;
  let nodes = [];
  const flush = () => {
    if (!nodes.length) return;
    const [first] = nodes;
    const block = nodes.length === 1 && decodeNode(first);
    blocks.push({
      ...(block || { type: 'opaqueMdx', value: body.slice(first.position.start.offset, nodes.at(-1).position.end.offset) }),
      id: id ?? randomUUID(),
    });
    nodes = [];
  };
  for (const node of tree(body).children) {
    const match = node.type === 'mdxFlowExpression' && marker.exec(node.value);
    if (!match) {
      if (id) nodes.push(node);
      else {
        // Standalone Markdown/MDX written externally becomes one block per AST node.
        nodes = [node];
        flush();
      }
      continue;
    }
    flush();
    id = match[1];
    if (!blockIdPattern.test(id) || ids.has(id)) throw new Error('Invalid or duplicated block ID');
    ids.add(id);
  }
  flush();
  if (blocks.length > 80) throw new Error('Sample MDX exceeds its block limit');
  return { metadata, blocks };
}
