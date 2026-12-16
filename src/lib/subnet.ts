export function ipToInt(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet < 0 || octet > 255) return null;
    value = ((value << 8) | octet) >>> 0;
  }
  return value;
}

export function intToIp(value: number): string {
  return [value >>> 24, (value >>> 16) & 255, (value >>> 8) & 255, value & 255].join('.');
}

export function prefixFromMask(mask: string): number | null {
  const value = ipToInt(mask);
  if (value === null) return null;
  const bits = value.toString(2).padStart(32, '0');
  if (!/^1*0*$/.test(bits)) return null;
  return bits.indexOf('0') === -1 ? 32 : bits.indexOf('0');
}

export function maskFromPrefix(prefix: number): string {
  if (prefix <= 0) return '0.0.0.0';
  if (prefix >= 32) return '255.255.255.255';
  return intToIp((0xffffffff << (32 - prefix)) >>> 0);
}

export function sameSubnet(ipA: string, mask: string, ipB: string): boolean {
  const a = ipToInt(ipA);
  const b = ipToInt(ipB);
  const m = ipToInt(mask);
  if (a === null || b === null || m === null) return false;
  return ((a & m) >>> 0) === ((b & m) >>> 0);
}

export function networkAddress(ip: string, mask: string): string | null {
  const value = ipToInt(ip);
  const m = ipToInt(mask);
  if (value === null || m === null) return null;
  return intToIp((value & m) >>> 0);
}

export function broadcastAddress(ip: string, mask: string): string | null {
  const value = ipToInt(ip);
  const m = ipToInt(mask);
  if (value === null || m === null) return null;
  return intToIp(((value & m) | (~m >>> 0)) >>> 0);
}

export interface SubnetAnswer {
  network: string;
  broadcast: string;
  firstHost: string;
  lastHost: string;
}

export function solveSubnet(ip: string, prefix: number): SubnetAnswer {
  const value = ipToInt(ip) ?? 0;
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const network = (value & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  return {
    network: intToIp(network),
    broadcast: intToIp(broadcast),
    firstHost: intToIp((network + 1) >>> 0),
    lastHost: intToIp((broadcast - 1) >>> 0),
  };
}

export interface SubnetQuestion {
  ip: string;
  prefix: number;
  mask: string;
  answer: SubnetAnswer;
  blockSize: number;
  totalAddresses: number;
  usableHosts: number;
}

const PREFIXES = [16, 18, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30];

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function generateSubnetQuestion(previous?: SubnetQuestion): SubnetQuestion {
  let question: SubnetQuestion;
  let guard = 0;
  do {
    const prefix = PREFIXES[randomInt(0, PREFIXES.length - 1)];
    const family = randomInt(0, 3);
    let ip: string;
    if (family === 0) {
      ip = `10.${randomInt(0, 255)}.${randomInt(0, 255)}.${randomInt(1, 254)}`;
    } else if (family === 1) {
      ip = `172.${randomInt(16, 31)}.${randomInt(0, 255)}.${randomInt(1, 254)}`;
    } else if (family === 2) {
      ip = `192.168.${randomInt(0, 255)}.${randomInt(1, 254)}`;
    } else {
      ip = `${randomInt(1, 223)}.${randomInt(1, 254)}.${randomInt(0, 255)}.${randomInt(1, 254)}`;
    }
    const mask = maskFromPrefix(prefix);
    const answer = solveSubnet(ip, prefix);
    const totalAddresses = 2 ** (32 - prefix);
    question = {
      ip,
      prefix,
      mask,
      answer,
      blockSize: totalAddresses,
      totalAddresses,
      usableHosts: totalAddresses - 2,
    };
    guard += 1;
  } while (
    previous &&
    previous.ip === question.ip &&
    previous.prefix === question.prefix &&
    guard < 8
  );
  return question;
}
