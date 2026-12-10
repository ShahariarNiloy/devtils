/**
 * The size of an input that was refused for being over `limitMb`, for the
 * refusal message. One decimal place, except when that would read as the
 * limit itself ("maximum 50 MB… This file is 50.0 MB"): then "just over 50 MB".
 */
export function sizeOverLimit(bytes: number, limitMb: number): string {
  const mb = (bytes / 1024 / 1024).toFixed(1);
  return Number(mb) <= limitMb ? `just over ${limitMb} MB` : `${mb} MB`;
}
