// TileTopia 2.5D instanced terrain & sprite-atlas shader (wgpu WGSL)

struct CameraUniform {
    view_proj: mat4x4<f32>,
};

@group(0) @binding(0)
var<uniform> camera: CameraUniform;

@group(0) @binding(1)
var atlas_tex: texture_2d<f32>;

@group(0) @binding(2)
var atlas_sampler: sampler;

struct VertexInput {
    @location(0) pos: vec2<f32>,
};

struct InstanceInput {
    @location(1) world_pos: vec3<f32>,   // x, y, z-elevation
    @location(2) size: vec2<f32>,        // width, height
    @location(3) color: vec4<f32>,       // RGBA tint
    @location(4) kind: f32,              // 0 = terrain, 1 = shadow, 2 = solid object, 3 = textured sprite
    @location(5) uv_rect: vec4<f32>,     // u0, v0, u1, v1
};

struct VertexOutput {
    @builtin(position) clip_pos: vec4<f32>,
    @location(0) color: vec4<f32>,
    @location(1) uv: vec2<f32>,
    @location(2) kind: f32,
    @location(3) atlas_uv: vec2<f32>,
};

@vertex
fn vs_main(v: VertexInput, inst: InstanceInput) -> VertexOutput {
    var out: VertexOutput;
    let wx = inst.world_pos.x + v.pos.x * inst.size.x;
    let wy = inst.world_pos.y + v.pos.y * inst.size.y - inst.world_pos.z;
    let local_uv = v.pos + vec2<f32>(0.5, 0.5);
    out.clip_pos = camera.view_proj * vec4<f32>(wx, wy, 0.0, 1.0);
    out.color = inst.color;
    out.uv = local_uv;
    out.kind = inst.kind;
    out.atlas_uv = mix(inst.uv_rect.xy, inst.uv_rect.zw, local_uv);
    return out;
}

@fragment
fn fs_main(in: VertexOutput) -> @location(0) vec4<f32> {
    // Sample unconditionally so control flow remains uniform for WGSL textureSample
    let tex_col = textureSample(atlas_tex, atlas_sampler, in.atlas_uv);

    // Soft circular contact shadow
    if (in.kind > 0.5 && in.kind < 1.5) {
        let d = length((in.uv - vec2<f32>(0.5, 0.5)) * 2.0);
        let alpha = clamp(1.0 - d * d, 0.0, 1.0) * in.color.a;
        return vec4<f32>(in.color.rgb, alpha);
    }

    // Textured 2.5D sprite from GPU atlas
    if (in.kind > 2.5) {
        return vec4<f32>(tex_col.rgb * in.color.rgb, tex_col.a * in.color.a);
    }

    // Subtle top-down ambient gradient for solid terrain / fallback geometry
    let shade = mix(0.88, 1.08, 1.0 - in.uv.y);
    return vec4<f32>(in.color.rgb * shade, in.color.a);
}
