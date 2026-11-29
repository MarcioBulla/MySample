// ECC 200 ASCII encoding and single-region placement adapted from Label.zip.
function multiply(a: number, b: number) {
  let product = 0;
  while (b) {
    if (b & 1) product ^= a;
    b >>= 1;
    a <<= 1;
    if (a & 256) a ^= 0x12d;
  }
  return product;
}

function errorCorrection(data: number[], count: number) {
  let generator = [1];
  let root = 1;
  for (let i = 0; i < count; i++) {
    root = multiply(root, 2);
    const next = Array<number>(generator.length + 1).fill(0);
    generator.forEach((value, j) => {
      next[j] ^= value;
      next[j + 1] ^= multiply(value, root);
    });
    generator = next;
  }

  const work = data.concat(Array<number>(count).fill(0));
  for (let i = 0; i < data.length; i++) {
    const factor = work[i];
    if (factor) generator.forEach((value, j) => { work[i + j] ^= multiply(factor, value); });
  }
  return work.slice(data.length);
}

export function encodeLabelUid(uid: string) {
  if (!/^[0-9A-HJKMNP-TV-Z]{16}$/.test(uid)) throw new Error('Invalid 16-character Crockford Base32 UID');

  const data: number[] = [];
  for (let i = 0; i < uid.length; i++) {
    const pair = uid.slice(i, i + 2);
    if (/^\d{2}$/.test(pair)) {
      data.push(130 + Number(pair));
      i++;
    } else {
      data.push(uid.charCodeAt(i) + 1);
    }
  }

  // An ASCII payload of 16 Crockford symbols occupies 8–16 codewords.
  const [size, capacity, checkCount] = data.length <= 8 ? [14, 8, 10]
    : data.length <= 12 ? [16, 12, 12] : [18, 18, 14];
  if (data.length < capacity) data.push(129);
  while (data.length < capacity) {
    const value = 130 + (149 * (data.length + 1) % 253);
    data.push(value > 254 ? value - 254 : value);
  }

  const codewords = data.concat(errorCorrection(data, checkCount));
  const n = size - 2;
  const modules = Array.from({ length: n }, () => Array<number>(n).fill(-1));
  let position = 0;
  const place = (coordinates: number[][]) => {
    const codeword = codewords[position++];
    coordinates.forEach(([row, col], bit) => {
      if (row < 0) { row += n; col += 4 - (n + 4) % 8; }
      if (col < 0) { col += n; row += 4 - (n + 4) % 8; }
      modules[row][col] = (codeword >> (7 - bit)) & 1;
    });
  };
  const utah = (r: number, c: number) => place([
    [r - 2, c - 2], [r - 2, c - 1], [r - 1, c - 2], [r - 1, c - 1],
    [r - 1, c], [r, c - 2], [r, c - 1], [r, c],
  ]);

  let r = 4;
  let c = 0;
  do {
    if (r === n && c === 0) place([[n - 1, 0], [n - 1, 1], [n - 1, 2], [0, n - 2], [0, n - 1], [1, n - 1], [2, n - 1], [3, n - 1]]);
    if (r === n - 2 && c === 0 && n % 4 !== 0) place([[n - 3, 0], [n - 2, 0], [n - 1, 0], [0, n - 4], [0, n - 3], [0, n - 2], [0, n - 1], [1, n - 1]]);
    if (r === n - 2 && c === 0 && n % 8 === 4) place([[n - 3, 0], [n - 2, 0], [n - 1, 0], [0, n - 2], [0, n - 1], [1, n - 1], [2, n - 1], [3, n - 1]]);
    if (r === n + 4 && c === 2 && n % 8 === 0) place([[n - 1, 0], [n - 1, n - 1], [0, n - 3], [0, n - 2], [0, n - 1], [1, n - 3], [1, n - 2], [1, n - 1]]);
    do {
      if (r < n && c >= 0 && modules[r][c] === -1) utah(r, c);
      r -= 2;
      c += 2;
    } while (r >= 0 && c < n);
    r++;
    c += 3;
    do {
      if (r >= 0 && c < n && modules[r][c] === -1) utah(r, c);
      r += 2;
      c -= 2;
    } while (r < n && c >= 0);
    r += 3;
    c++;
  } while (r < n || c < n);

  if (modules[n - 1][n - 1] === -1) {
    modules[n - 1][n - 1] = 1;
    modules[n - 2][n - 2] = 1;
  }

  return Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => {
    if (y === 0) return x % 2 === 0;
    if (y === size - 1 || x === 0) return true;
    if (x === size - 1) return y % 2 === 1;
    return modules[y - 1][x - 1] === 1;
  }));
}
