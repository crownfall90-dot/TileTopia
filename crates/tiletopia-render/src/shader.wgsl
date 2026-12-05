// TileTopia 2.5D instanced terrain & object shader (wgpu WGSL)

struct CameraUniform {
    view_proj: mat4x4<f32>,
};

@group(0) @binding(0)
var<uniform> camera: CameraUniform;

struct VertexInput {
    @location(0) pos: vec2<f32>,
};

struct InstanceInput {
    @location(1) world_pos: vec3<f32>,   // x, y, z-elevation
    @location(2) size: vec2<f32>,        // width, height
    @location(3) color: vec4<f32>,       // RGBA
    @location(4) kind: f32,              // 0 = terrain diamond/quad, 1 = shadow, 2 = 2.5D object
};

struct VertexOutput {
    @builtin(position) clip_pos: vec4<f32>,
    @location(0) color: vec4<f32>,
    @location(1) uv: vec2<f32>,
    @location(2) kind: f32,
};

@vertex
fn vs_main(v: VertexInput, inst: InstanceInput) -> VertexOutput {
    var out: VertexOutput;
    let wx = inst.world_pos.x + v.pos.x * inst.size.x;
    let wy = inst.world_pos.y + v.pos.y * inst.size.y - inst.world_pos.z;
    out.clip_pos = camera.view_proj * vec4<f32>(wx, wy, 0.0, 1.0);
    out.color = inst.color;
    out.uv = v.pos + vec2<f32>(0.5, 0.5);
    out.kind = inst.kind;
    return out;
}

@fragment
fn fs_main(in: VertexOutput) -> @location(0) vec4<f32> {
    // Soft diamond / isometric tile edge or soft circular shadow
    if (in.kind > 0.5 && in.kind < 1.5) {
        let d = length((in.uv - vec2<f32>(0.5, 0.5)) * 2.0);
        let alpha = clamp(1.0 - d * d, 0.0, 1.0) * in.color.a;
        return vec4<f32>(in.color.rgb, alpha);
    }
    // Subtle top-down ambient gradient for 2.5D depth
    let shade = mix(0.88, 1.08, 1.0 - in.uv.y);
    return vec4<f32>(in.color.rgb * shade, in.color.a);
}
