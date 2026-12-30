declare module 'opentype.js' {
  export interface Font { getPath(text: string, x: number, y: number, size: number): { toPathData(decimals: number): string }; getAdvanceWidth(text: string, size: number): number }
  const opentype: { parse(data: ArrayBuffer): Font };
  export default opentype;
}
