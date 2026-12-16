import { createHash, randomUUID } from 'node:crypto';
import { closeSync, constants, fstatSync, fsyncSync, linkSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { maxDocumentBytes, parseSampleMdx, serializeSampleMdx } from './sample-mdx.mjs';

const uidPattern = /^[0-9A-HJKMNP-TV-Z]{16}$/;
const digestPattern = /^[a-f0-9]{64}$/;
const assetLimit = 2_000_000;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

function folder(path) {
  try { mkdirSync(path, { mode: 0o700 }); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
  if (!lstatSync(path).isDirectory()) throw new Error('Unsafe sample document directory');
  return path;
}

function syncFolder(path) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  try { fsyncSync(fd); } finally { closeSync(fd); }
}

function readBytes(path, limit) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size > limit) throw new Error('Invalid sample document file');
    const bytes = readFileSync(fd);
    if (bytes.length > limit) throw new Error('Sample document file exceeds its limit');
    return bytes;
  } finally {
    closeSync(fd);
  }
}

function publish(path, bytes, limit) {
  const directory = dirname(path);
  const temp = join(directory, `.${randomUUID()}.tmp`);
  const fd = openSync(temp, 'wx', 0o600);
  try {
    try {
      writeFileSync(fd, bytes);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    try {
      linkSync(temp, path);
    } catch (error) {
      if (error.code !== 'EEXIST' || !readBytes(path, limit).equals(bytes)) throw error;
    }
  } finally {
    unlinkSync(temp);
  }
  syncFolder(directory);
}

export function sampleDocumentStore(directory) {
  const state = realpathSync(directory);
  function sampleFolders(uid) {
    if (!uidPattern.test(uid)) throw new Error('Invalid sample document identity');
    const root = folder(join(state, 'samples'));
    const sample = folder(join(root, uid));
    return { sample, root, revisions: folder(join(sample, 'revisions')), assets: folder(join(sample, 'assets')) };
  }

  function readDocument(uid, digest) {
    if (!digestPattern.test(digest)) throw new Error('Invalid sample revision');
    const { revisions, assets } = sampleFolders(uid);
    const bytes = readBytes(join(revisions, `${digest}.mdx`), maxDocumentBytes);
    const actualDigest = sha256(bytes);
    const source = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const { metadata, blocks } = parseSampleMdx(source);
    const hydrated = blocks.map(block => {
      if (block.type !== 'image' && block.type !== 'attachment') return block;
      if (typeof block.asset !== 'string' || !digestPattern.test(block.asset)) throw new Error('Invalid sample asset reference');
      const { asset, mediaType, ...properties } = block;
      const payload = readBytes(join(assets, asset), assetLimit);
      if (sha256(payload) !== asset) throw new Error('Sample asset integrity check failed');
      if (block.type === 'image' && !['image/png', 'image/jpeg', 'image/webp'].includes(mediaType)) throw new Error('Invalid image format');
      const base64 = payload.toString('base64');
      return { ...properties, value: block.type === 'image' ? `data:${mediaType};base64,${base64}` : base64 };
    });
    return { metadata, blocks: hydrated, changedExternally: actualDigest !== digest };
  }

  return {
    read: readDocument,
    purge(uid) {
      if (!uidPattern.test(uid)) throw new Error('Invalid sample document identity');
      const root = folder(join(state, 'samples'));
      rmSync(join(root, uid), { recursive: true, force: true });
      syncFolder(root);
    },
    write(sample, blocks, metadata) {
      const { revisions, assets, sample: sampleDir, root } = sampleFolders(sample.uid);
      const stored = blocks.map(block => {
        if (block.type !== 'image' && block.type !== 'attachment') return block;
        const { value, ...properties } = block;
        const image = block.type === 'image' && /^data:(image\/(?:png|jpeg|webp));base64,(.*)$/.exec(value);
        if (block.type === 'image' && !image) throw new Error('Invalid image format');
        const bytes = Buffer.from(image ? image[2] : value, 'base64');
        if (bytes.length > assetLimit) throw new Error('Sample asset exceeds its storage limit');
        const asset = sha256(bytes);
        publish(join(assets, asset), bytes, assetLimit);
        return { ...properties, asset, ...(image ? { mediaType: image[1] } : {}) };
      });
      const source = Buffer.from(serializeSampleMdx(sample, stored, metadata));
      const digest = sha256(source);
      publish(join(revisions, `${digest}.mdx`), source, maxDocumentBytes);
      syncFolder(sampleDir);
      syncFolder(root);
      syncFolder(state);
      const verified = readDocument(sample.uid, digest);
      if (verified.changedExternally || !isDeepStrictEqual(verified.blocks, JSON.parse(JSON.stringify(blocks)))) throw new Error('Sample document round-trip changed its content');
      return { digest, path: `samples/${sample.uid}/revisions/${digest}.mdx`, assets: stored.filter(block => block.asset) };
    },
  };
}
