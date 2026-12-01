// TD ImageFX Library, Copyright (c) 2026 Wenjun II. MIT License (see LICENSE).
layout(location = 0) out vec4 fragColor;

uniform float uMix;
uniform float uInvert;
uniform float uExposure;
uniform float uBrightness;
uniform float uOffset;
uniform float uContrast;
uniform float uPivot;
uniform float uSaturation;
uniform float uVibrance;
uniform float uHue;
uniform float uTemperature;
uniform float uTint;
uniform float uGamma;
uniform float uBlackPoint;
uniform float uWhitePoint;
uniform vec3 uLift;
uniform vec3 uGain;
uniform float uShadows;
uniform float uMidtones;
uniform float uHighlights;
uniform float uBlacks;
uniform float uWhites;
uniform float uToe;
uniform float uShoulder;
uniform vec3 uShadowBalance;
uniform vec3 uMidtoneBalance;
uniform vec3 uHighlightBalance;
uniform float uBalancePreserveLuma;
uniform float uClarity;
uniform float uDehaze;
uniform float uMonochrome;
uniform float uSepia;
uniform float uFade;
uniform float uSolarizeAmount;
uniform float uSolarizePoint;
uniform float uThresholdAmount;
uniform float uThresholdLevel;
uniform float uThresholdSoftness;
uniform float uPosterizeAmount;
uniform float uPosterizeLevels;
uniform float uDuotoneAmount;
uniform vec4 uDuotoneShadow;
uniform vec4 uDuotoneHighlight;
uniform float uOverlayEnabled;
uniform vec4 uOverlayColor;
uniform float uOverlayAmount;
uniform float uOverlayMode;
uniform float uGrainAmount;
uniform float uGrainSize;
uniform float uGrainColored;
uniform float uGrainSeed;
uniform float uVignetteAmount;
uniform float uVignetteMidpoint;
uniform float uVignetteFeather;
uniform float uVignetteRoundness;

float colorLuma(vec3 color) {
    return dot(color, vec3(0.2126, 0.7152, 0.0722));
}

float colorHash(vec2 value) {
    vec3 p3 = fract(vec3(value.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

vec3 colorRgbToHsv(vec3 color) {
    vec4 K = vec4(0.0, -0.3333333333, 0.6666666667, -1.0);
    vec4 p = mix(vec4(color.bg, K.wz), vec4(color.gb, K.xy), step(color.b, color.g));
    vec4 q = mix(vec4(p.xyw, color.r), vec4(color.r, p.yzx), step(p.x, color.r));
    float d = q.x - min(q.w, q.y);
    float e = 1.0e-10;
    return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}

vec3 colorHsvToRgb(vec3 color) {
    vec3 p = abs(fract(color.xxx + vec3(0.0, 0.6666666667, 0.3333333333)) * 6.0 - 3.0);
    return color.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), color.y);
}

vec3 colorOverlayBlend(vec3 base, vec3 layer, float mode) {
    if (mode < 0.5) {
        return layer;
    }
    if (mode < 1.5) {
        return base * layer;
    }
    if (mode < 2.5) {
        return 1.0 - (1.0 - base) * (1.0 - layer);
    }
    if (mode < 3.5) {
        return mix(2.0 * base * layer, 1.0 - 2.0 * (1.0 - base) * (1.0 - layer), step(0.5, base));
    }
    if (mode < 4.5) {
        return (1.0 - 2.0 * layer) * base * base + 2.0 * layer * base;
    }
    if (mode < 5.5) {
        return mix(2.0 * base * layer, 1.0 - 2.0 * (1.0 - base) * (1.0 - layer), step(0.5, layer));
    }
    if (mode < 6.5) {
        vec3 baseHsv = colorRgbToHsv(base);
        vec3 layerHsv = colorRgbToHsv(layer);
        return colorHsvToRgb(vec3(layerHsv.xy, baseHsv.z));
    }
    if (mode < 7.5) {
        return abs(base - layer);
    }
    if (mode < 8.5) {
        return min(base, layer);
    }
    if (mode < 9.5) {
        return max(base, layer);
    }
    if (mode < 10.5) {
        return min(base / max(vec3(1.0) - layer, vec3(1.0e-4)), vec3(1.0));
    }
    if (mode < 11.5) {
        return max(vec3(1.0) - (vec3(1.0) - base) / max(layer, vec3(1.0e-4)), vec3(0.0));
    }
    if (mode < 12.5) {
        return min(base + layer, vec3(1.0));
    }
    if (mode < 13.5) {
        return max(base + layer - vec3(1.0), vec3(0.0));
    }
    if (mode < 14.5) {
        return base + layer - 2.0 * base * layer;
    }
    vec3 baseHsv = colorRgbToHsv(base);
    vec3 layerHsv = colorRgbToHsv(layer);
    return colorHsvToRgb(vec3(baseHsv.xy, layerHsv.z));
}

void main() {
    vec4 source = texture(sTD2DInputs[0], vUV.st);
    vec3 color = max(source.rgb, vec3(0.0));

    float whitePoint = max(uWhitePoint, uBlackPoint + 1.0e-4);
    color = clamp((color - vec3(uBlackPoint)) / (whitePoint - uBlackPoint), 0.0, 1.0);
    color *= exp2(uExposure);
    color = max(color + uLift + vec3(uOffset), vec3(0.0))
        * max(uGain, vec3(0.0));

    vec3 balance = vec3(
        1.0 + 0.18 * uTemperature + 0.08 * uTint,
        1.0 - 0.12 * uTint,
        1.0 - 0.18 * uTemperature + 0.08 * uTint
    );
    color *= max(balance, vec3(0.05));
    color = pow(max(color, vec3(0.0)), vec3(1.0 / max(uGamma, 0.05)));
    float pivot = clamp(uPivot, 0.0, 1.0);
    color = (color - pivot) * max(uContrast, 0.0) + pivot + uBrightness;

    float luminance = colorLuma(color);
    float shadowMask = 1.0 - smoothstep(0.0, 0.58, luminance);
    float midtoneMask = 1.0 - smoothstep(0.18, 0.52, abs(luminance - 0.5));
    float highlightMask = smoothstep(0.42, 1.0, luminance);
    float blackMask = 1.0 - smoothstep(0.02, 0.30, luminance);
    float whiteMask = smoothstep(0.70, 0.98, luminance);
    color += vec3(0.35 * uShadows * shadowMask);
    color += vec3(0.30 * uMidtones * midtoneMask);
    color += vec3(0.35 * uHighlights * highlightMask);
    color += vec3(0.25 * uBlacks * blackMask);
    color += vec3(0.25 * uWhites * whiteMask);
    color += vec3(0.22 * uToe * shadowMask * (1.0 - clamp(color, 0.0, 1.0)));
    color -= vec3(0.22 * uShoulder * highlightMask * clamp(color, 0.0, 1.0));

    float balanceLumaBefore = colorLuma(color);
    color += 0.30 * (
        uShadowBalance * shadowMask
        + uMidtoneBalance * midtoneMask
        + uHighlightBalance * highlightMask
    );
    float balanceLumaAfter = colorLuma(color);
    color -= vec3(
        (balanceLumaAfter - balanceLumaBefore)
        * clamp(uBalancePreserveLuma, 0.0, 1.0)
    );

    ivec2 sourceSize = textureSize(sTD2DInputs[0], 0);
    vec2 texel = 1.0 / vec2(max(sourceSize, ivec2(1)));
    vec3 localAverage = 0.25 * (
        texture(sTD2DInputs[0], clamp(vUV.st + vec2(texel.x, 0.0), 0.0, 1.0)).rgb
        + texture(sTD2DInputs[0], clamp(vUV.st - vec2(texel.x, 0.0), 0.0, 1.0)).rgb
        + texture(sTD2DInputs[0], clamp(vUV.st + vec2(0.0, texel.y), 0.0, 1.0)).rgb
        + texture(sTD2DInputs[0], clamp(vUV.st - vec2(0.0, texel.y), 0.0, 1.0)).rgb
    );
    color += (color - localAverage) * uClarity;
    float dehazeContrast = 1.0 + 0.65 * uDehaze;
    color = (color - 0.5) * dehazeContrast + 0.5;
    color += vec3(0.08 * uDehaze);

    vec3 hsv = colorRgbToHsv(max(color, vec3(0.0)));
    hsv.x = fract(hsv.x + uHue);
    color = colorHsvToRgb(hsv);
    luminance = colorLuma(color);
    color = mix(vec3(luminance), color, max(uSaturation, 0.0));
    float chroma = max(color.r, max(color.g, color.b)) - min(color.r, min(color.g, color.b));
    float vibranceScale = 1.0 + clamp(uVibrance, -1.0, 1.0) * (1.0 - clamp(chroma, 0.0, 1.0));
    color = mix(vec3(colorLuma(color)), color, max(vibranceScale, 0.0));

    color = mix(color, vec3(1.0) - color, clamp(uInvert, 0.0, 1.0));
    luminance = colorLuma(color);
    color = mix(color, vec3(luminance), clamp(uMonochrome, 0.0, 1.0));
    vec3 sepia = vec3(
        dot(color, vec3(0.393, 0.769, 0.189)),
        dot(color, vec3(0.349, 0.686, 0.168)),
        dot(color, vec3(0.272, 0.534, 0.131))
    );
    color = mix(color, sepia, clamp(uSepia, 0.0, 1.0));

    vec3 faded = color * 0.78 + vec3(0.11);
    color = mix(color, faded, clamp(uFade, 0.0, 1.0));
    vec3 solarizeMask = smoothstep(
        vec3(clamp(uSolarizePoint, 0.0, 1.0) - 0.04),
        vec3(clamp(uSolarizePoint, 0.0, 1.0) + 0.04),
        color
    );
    vec3 solarized = mix(color, vec3(1.0) - color, solarizeMask);
    color = mix(color, solarized, clamp(uSolarizeAmount, 0.0, 1.0));
    luminance = colorLuma(color);
    float thresholdSoftness = max(uThresholdSoftness, 0.001);
    float thresholdValue = smoothstep(
        uThresholdLevel - thresholdSoftness,
        uThresholdLevel + thresholdSoftness,
        luminance
    );
    color = mix(
        color,
        vec3(thresholdValue),
        clamp(uThresholdAmount, 0.0, 1.0)
    );

    float levels = max(floor(uPosterizeLevels + 0.5), 2.0);
    vec3 posterized = floor(clamp(color, 0.0, 1.0) * (levels - 1.0) + 0.5) / (levels - 1.0);
    color = mix(color, posterized, clamp(uPosterizeAmount, 0.0, 1.0));

    luminance = clamp(colorLuma(color), 0.0, 1.0);
    vec3 duotone = mix(uDuotoneShadow.rgb, uDuotoneHighlight.rgb, luminance);
    float duotoneAlpha = mix(
        uDuotoneShadow.a,
        uDuotoneHighlight.a,
        luminance
    );
    color = mix(
        color,
        duotone,
        clamp(uDuotoneAmount * duotoneAlpha, 0.0, 1.0)
    );

    if (uGrainAmount > 0.0) {
        float grainScale = mix(180.0, 2160.0, clamp(uGrainSize, 0.0, 1.0));
        vec2 grainCell = floor(vUV.st * grainScale) + vec2(uGrainSeed * 13.17);
        float grainMono = colorHash(grainCell) - 0.5;
        vec3 grainColor = vec3(
            colorHash(grainCell + 17.0),
            colorHash(grainCell + 37.0),
            colorHash(grainCell + 71.0)
        ) - 0.5;
        vec3 grain = mix(vec3(grainMono), grainColor, clamp(uGrainColored, 0.0, 1.0));
        color += grain * (0.35 * clamp(uGrainAmount, 0.0, 1.0));
    }

    float aspect = float(max(sourceSize.x, 1)) / float(max(sourceSize.y, 1));
    vec2 vignetteUv = vUV.st - 0.5;
    vignetteUv.x *= mix(1.0, aspect, clamp(uVignetteRoundness, 0.0, 1.0));
    float vignetteDistance = length(vignetteUv) * 1.41421356237;
    float vignetteMask = smoothstep(
        clamp(uVignetteMidpoint, 0.0, 1.0),
        clamp(uVignetteMidpoint + max(uVignetteFeather, 0.001), 0.001, 1.5),
        vignetteDistance
    );
    color *= max(0.0, 1.0 - uVignetteAmount * vignetteMask);

    if (uOverlayEnabled > 0.5 && uOverlayAmount > 0.0) {
        vec3 blended = colorOverlayBlend(clamp(color, 0.0, 1.0), uOverlayColor.rgb, uOverlayMode);
        float overlayMix = clamp(uOverlayAmount * uOverlayColor.a, 0.0, 1.0);
        color = mix(color, blended, overlayMix);
    }

    color = clamp(color, 0.0, 1.0);
    float mixAmount = clamp(uMix, 0.0, 1.0);
    fragColor = TDOutputSwizzle(vec4(mix(source.rgb, color, mixAmount), source.a));
}
