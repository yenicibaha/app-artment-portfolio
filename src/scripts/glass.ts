import { CanvasTexture, Mesh, PlaneGeometry, ShaderMaterial, Vector2, type Texture } from "three";

/** The evening sky, by the height of the direction one looks in. */
export const DUSK = `vec3 dusk(float y){ vec3 c = mix(vec3(.300,.130,.125), vec3(.125,.080,.165), smoothstep(-.01,.13,y)); c = mix(c, vec3(.030,.048,.135), smoothstep(.08,.42,y)); return mix(c, vec3(.008,.017,.060), smoothstep(.35,.95,y)); }`;
let none: Texture | undefined;

/** A window of black panes that clear one after another: behind it a room with the app's picture, on it the evening sky. Its corner is at the bottom left. */
export function createGlass(W: number, H: number, seed: number, pane = 2.1) {
  if (!none) { const blank = document.createElement("canvas"); blank.width = blank.height = 4; none = new CanvasTexture(blank); }
  const uniforms = { a: { value: none as Texture }, b: { value: none as Texture }, turn: { value: 0 }, open: { value: 0 }, fitA: { value: new Vector2(1, 1) }, fitB: { value: new Vector2(1, 1) }, seed: { value: seed * 7.3 }, size: { value: new Vector2(W, H) } };
  const glass = new Mesh(new PlaneGeometry(W, H).translate(W / 2, H / 2, 0), new ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 p, eye; void main(){ p = position; eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform sampler2D a, b; uniform float turn, open, seed; uniform vec2 size, fitA, fitB; varying vec3 p, eye;
      ${DUSK}
      float hash(float n){ return fract(sin(n*12.9898)*43758.5453); }
      vec3 screen(vec2 u){ u = clamp(u, .004, .996); vec2 dx = dFdx(u), dy = dFdy(u), v = u - .5;
        return mix(textureGrad(a, .5 + v*fitA, dx*fitA, dy*fitA).rgb, textureGrad(b, .5 + v*fitB, dx*fitB, dy*fitB).rgb, smoothstep(0., .12, turn*1.12 - u.x)); }
      void main(){
        vec3 d = normalize(p - eye); float deep = .85;
        vec2 q = p.xy + d.xy*(deep/max(-d.z, .08)), u = q/size, in_ = clamp(u, 0., 1.);
        float off = length((u - in_)*size), wall = step(1e-4, off);
        vec3 room = screen(in_); room = mix(room, room*.34 + vec3(.05,.034,.02), wall);
        float n = max(3., floor(size.x/${pane.toFixed(2)} + .5)), pw = size.x/n, i = floor(p.x/pw), at = fract(p.x/pw)*pw, joint = min(at, pw - at);
        float o = smoothstep(0., 1., open*(1. + .85) - (abs(i - (n - 1.)*.5)/n)*1.7);
        vec3 tilt = normalize(vec3((hash(i + seed) - .5)*.035, (hash(i*3.1 + seed) - .5)*.03, 1.)), r = reflect(d, tilt);
        float f = .045 + .95*pow(1. - clamp(-d.z, 0., 1.), 5.);
        vec3 sky = dusk(abs(r.y)); if (r.y < 0.) sky *= .3;
        float city = step(r.y, .05 + .05*hash(floor(r.x*26.) + 3.)); sky = mix(sky, vec3(.02,.022,.045), city*.8);
        vec3 black = vec3(.0022,.003,.0052) + room*.012 + sky*(.10 + f*1.1);
        vec3 c = mix(black, room*(1. - f*.5) + sky*f*.5, o);
        c = mix(c, vec3(.004,.005,.008), (1. - smoothstep(.018, .018 + fwidth(p.x)*1.2 + .004, joint))*mix(.9, .0, o));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  return { glass, uniforms };
}
