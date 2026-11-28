/** The glyphs the backdrop prints, lightest to heaviest. */
export const RAMP: string;
/** The field's colour ribbon: cyan → blue → magenta → yellow → cyan (sRGB hex). */
export const STOPS: readonly string[];
/** GLSL ES 1.0 defining `vec4 flow(vec2 p)`; needs uniforms uTime, uStops[6], uTint, uTintMix declared before it; `#define FIELD_DENSITY` optional (1). */
export const FIELD_GLSL: string;
/** A full-screen quad's vertex shader (attribute aPos, varying vUv, uniform uUvScale). */
export const QUAD_VS: string;
export const STOPS_LINEAR: Float32Array;
/** Any colours as the shader's six stops: a loop through them, in linear light. */
export function stopsFrom(colors?: readonly string[]): Float32Array;
export function lin(v: number): number;
/** Any CSS colour in linear light; null (with a warning) when it is not a colour. */
export function hexLin(color: string): [number, number, number] | null;
export function toSrgb(v: number): number;
export function program(gl: WebGLRenderingContext, fs: string, vs?: string): { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
/** A full-screen quad in attribute 0; returns its buffer. */
export function quad(gl: WebGLRenderingContext): WebGLBuffer | null;
