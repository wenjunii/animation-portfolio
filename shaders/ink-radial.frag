// TD ImageFX Library, Copyright (c) 2026 Wenjun II. MIT License (see LICENSE).
layout(location = 0) out vec4 fragColor;
uniform float uMix, uBackground, uTime, uSeed;
uniform vec2 uCenter;
uniform float uScale, uRotation, uCoverage, uSpread, uStretch;
uniform float uLiquidEnabled, uFlowAmount, uFlowSpeed, uDirection, uDrift;
uniform float uSwirl, uTurbulence, uWander, uMarbling, uFilaments;
uniform float uInkAmount, uWashAmount, uBleed, uEdge, uGranulation, uDryBrush;
uniform float uParticlesEnabled, uParticleAmount, uParticleDensity, uParticleSize;
uniform float uParticleSoftness, uParticleSpeed, uParticleJitter, uParticleFlow;
uniform float uParticleSpread, uParticleTrail, uPaperTexture, uPaperGrain, uVignette;
uniform float uParticleFieldEnabled, uParticleColumns, uParticleShape, uParticleDepth;
uniform float uFieldDensity, uFieldSize, uFieldTime;
uniform vec4 uInkColor, uWashColor, uParticleColor, uPaperColor;
uniform float uPatternEnabled, uPatternAmount, uPatternMode, uPatternSurface;
uniform float uPatternDensity, uPatternSize, uPatternSoftness, uPatternStretch;
uniform float uPatternStagger, uPatternWarp, uPatternFoldScale, uPatternSpeed;
uniform float uPatternRotation, uPatternFlow, uPatternShading, uPatternSeed;
uniform vec4 uPatternColor, uPatternBackground;
uniform float uGlitterEnabled, uGlitterAmount, uGlitterDensity, uGlitterSize;
uniform float uGlitterSoftness, uGlitterBrightness, uGlitterSurface, uGlitterThreshold;
uniform float uGlitterEdge, uGlitterSpread, uGlitterSpeed, uGlitterDirection;
uniform float uGlitterFlow, uGlitterJitter, uGlitterSeed, uGlitterShimmer;
uniform float uGlitterTwinkleSpeed, uGlitterStars, uGlitterStarLength, uGlitterStarRotation;
uniform float uGlitterGlow, uGlitterGlowRadius;
uniform vec4 uGlitterColor;
uniform float uStaticEnabled, uStaticAmount, uStaticDensity, uStaticSize;
uniform float uStaticSoftness, uStaticBrightness, uStaticSurface, uStaticThreshold;
uniform float uStaticEdge, uStaticSpread, uStaticSeed, uStaticStars;
uniform float uStaticStarLength, uStaticStarRotation, uStaticGlow, uStaticGlowRadius;
uniform float uStaticShimmer, uStaticTwinkleSpeed, uStaticShimmerContrast;
uniform float uStaticShimmerFloor, uStaticShimmerRandom;
uniform vec4 uStaticColor;

uniform float uBrushEnabled, uBrushWeb, uBrushScale, uBrushWidth;
uniform float uBrushLength, uBrushFibers, uBrushCurl, uBrushContrast;
uniform float uBrushGlow, uBrushHaze;

uniform float uRadialEnabled, uRadialAmount, uRadialRings, uRadialSpeed;
uniform float uRadialSpiral, uRadialWarp, uRadialCore, uRadialGlow;
uniform float uRadialAtmosphere, uRadialFalloff;
float hash21(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}
float noise2(vec2 p) {
    vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
               mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);
}
mat2 rot(float a) { float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float fbm(vec2 p) {
    float v=0., a=.53;
    for(int i=0;i<4;i++) { v+=a*noise2(p); p=rot(.53)*p*2.07+17.1; a*=.47; }
    return v;
}
vec2 flow(vec2 p, float t, float seed) {
    vec2 q=p;
    // Smoothly wandering vortex centers: a bounded inverse coordinate map.
    // No per-frame random reseeding, no feedback accumulation, no singularities.
    for(int i=0;i<3;i++) {
        float k=float(i), phase=seed*.13+k*2.094;
        vec2 c=.72*vec2(cos(phase+t*.31),sin(phase*1.7+t*.27));
        c+=uWander*.34*vec2(sin(t*.49+k),cos(t*.37-k));
        vec2 d=q-c;
        float turn=uSwirl*uFlowAmount*(i==1 ? -1. : 1.)*2.1*exp(-dot(d,d)*1.2);
        q=c+rot(turn)*d;
    }
    vec2 n=vec2(fbm(q*2.3+seed+t*.11),fbm(q*2.3-seed-t*.09+31.7))-.5;
    q+=n*uTurbulence*uFlowAmount;
    return q;
}
// Straight-color over, stored internally as premultiplied RGBA.
vec4 overInk(vec4 base, vec4 ink, float amount) {
    float a=clamp(ink.a*amount,0.,1.);
    return vec4(ink.rgb*a + base.rgb*(1.-a), a+base.a*(1.-a));
}
float grains(vec2 p, float t, float seed) {
    // Fixed grid spacing makes radius and density independent controls.
    vec2 g=p*135.0 + t*vec2(2.2,-1.3);
    vec2 cell=floor(g), f=fract(g);
    float dots=0.;
    if(uParticleDensity<=0.) return 0.;
    float radius=uParticleSize/16.0;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) {
        vec2 offset=vec2(x,y), id=cell+offset;
        float h=hash21(id+seed), h2=hash21(id+seed+37.2);
        vec2 center=.5+.32*vec2(sin(h*6.283+t),cos(h2*6.283+t*.73))*uParticleJitter;
        vec2 d=rot(.7)*(f-offset-center);
        d.x/=1.+uParticleTrail;
        float r=radius*mix(.35,1.,h2);
        float aa=max(fwidth(length(d)),.008);
        float dotMask=1.-smoothstep(max(0.,r*(1.-uParticleSoftness)-aa),r+aa,length(d));
        dots=max(dots,dotMask*step(h,clamp(uParticleDensity,0.,1.)));
    }
    return dots;
}
// A screen-space particle treatment of the EXISTING foreground. It never
// feeds coordinates/time back into flow(), currents, radial phases or glitter.
// The stationary point lattice reveals the original moving pattern through it.
vec2 currentVelocity(vec2 p, float t, float seed);
vec2 fieldVelocity(vec2 screen, float t, float seed);
vec2 fieldGrains(vec2 screen, float seed) {
    float aspect=uTD2DInfos[0].res.z/max(uTD2DInfos[0].res.w,1.);
    vec2 g=screen*clamp(floor(uParticleColumns+.5),8.,500.)/max(aspect,.001);
    vec2 cell=floor(g), f=fract(g);
    vec2 dots=vec2(0.);
    if(uFieldDensity<=0.) return dots;
    float radius=mix(.035,.43,pow(clamp((uFieldSize-.3)/7.7,0.,1.),.62));
    float aa=clamp(max(length(dFdx(g)),length(dFdy(g)))*.65,.008,.28);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) {
        vec2 offset=vec2(x,y), id=cell+offset;
        float h=hash21(id+seed), h2=hash21(id+seed+37.2);
        vec2 center=.5+.256*vec2(sin(h*6.283),cos(h2*6.283));
        if(uFieldTime!=0.) {
            // Move each seed's CENTER, never distort its local point metric.
            // Bounded flow-aligned wandering keeps round/square/spark shapes
            // intact and a complete 3x3 neighbor search at every resolution.
            vec2 world=(id+center)*aspect/clamp(floor(uParticleColumns+.5),8.,500.);
            vec2 velocity=fieldVelocity(world,uFieldTime*.08,seed);
            vec2 across=vec2(-velocity.y,velocity.x);
            float phase=h*6.2831853, travel=uFieldTime*1.2;
            center+=.18*((sin(travel+phase)-sin(phase))*velocity
                       +.35*(cos(travel*.73+phase)-cos(phase))*across);
        }
        vec2 d=f-offset-center;
        float r=radius*mix(1.,mix(.55,1.,h2),uParticleDepth);
        float metric=length(d);
        if(uParticleShape>.5 && uParticleShape<1.5) metric=max(abs(d.x),abs(d.y));
        if(uParticleShape>1.5) metric=min(length(d*vec2(1.,3.)),length(d*vec2(3.,1.)));
        float point=(1.-smoothstep(max(0.,r*.8-aa),r+aa,metric))*step(h,uFieldDensity);
        float light=mix(1.,.42+.78*h2,uParticleDepth);
        dots+=vec2(point,point*light)*(1.-dots.x);
    }
    return dots;
}
vec2 movingFieldGrains(vec2 screen, float seed) {
    return fieldGrains(screen,seed);
}
vec2 dreamFieldVelocity(vec2 p, float t, float seed) {
    vec2 drift=vec2(cos(radians(uDirection)),sin(radians(uDirection)));
    vec2 curl=vec2(-sin(p.y*2.3+t*.19+seed),cos(p.x*2.1-t*.17+seed));
    vec2 v=drift*(.35+uDrift)+curl*(.2+uSwirl*.35);
    v+=uTurbulence*.3*vec2(sin(p.y*9.+t),cos(p.x*8.-t*.7));
    return v/max(length(v),.08);
}
vec2 fieldVelocity(vec2 screen, float t, float seed) {
    vec2 p=rot(radians(uRotation))*(screen-uCenter)*uScale*2.;
    p.x/=max(uStretch,.25);
    vec2 v=uBrushEnabled>.5 ? currentVelocity(p,t,seed) : dreamFieldVelocity(p,t,seed);
    v.x*=max(uStretch,.25);
    v=rot(-radians(uRotation))*v;
    return v/max(length(v),.08);
}
vec3 glitterGrains(vec2 screen, float height, float seed) {
    // Fixed 16-pixel cells keep grain radius independent of density. Nine
    // neighbors support soft grains, star arms and halos across cell borders.
    float gt=uTime*uGlitterSpeed;
    float gs=seed+uGlitterSeed*.719+13.1;
    vec2 direction=vec2(cos(radians(uGlitterDirection)),sin(radians(uGlitterDirection)));
    vec2 coord=mix(screen,flow(screen,gt,gs),uGlitterFlow);
    vec2 g=(coord*height+direction*gt*8.)/16.;
    vec2 cell=floor(g), f=fract(g);
    float aa=max(length(fwidth(g))*.55,.008);
    vec3 lights=vec3(0.);
    if(uGlitterDensity<=0.) return lights;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) {
        vec2 id=cell+vec2(x,y);
        float h=hash21(id+gs), h2=hash21(id+gs+37.2);
        float alive=step(h,clamp(uGlitterDensity,0.,1.));
        vec2 center=.5+.32*vec2(sin(h*6.283+gt),cos(h2*6.283+gt*.73))*uGlitterJitter;
        vec2 d=f-vec2(x,y)-center;
        float distance=length(d), radius=uGlitterSize/16.*mix(.45,1.,h2);
        float grain=1.-smoothstep(max(0.,radius*(1.-uGlitterSoftness)-aa),radius+aa,distance);
        float pulse=.5+.5*sin(uTime*uGlitterTwinkleSpeed*6.2831853+h2*31.4159265);
        float shimmer=mix(1.,.12+.88*pow(pulse,4.),uGlitterShimmer);
        vec2 starCoord=rot(radians(uGlitterStarRotation))*d;
        float arm=min(radius*uGlitterStarLength,.7);
        float thickness=max(radius*.16,aa);
        float star=(1.-smoothstep(thickness,thickness+aa,abs(starCoord.x)))
                   *(1.-smoothstep(arm*.2,arm+aa,abs(starCoord.y)));
        star+=(1.-smoothstep(thickness,thickness+aa,abs(starCoord.y)))
              *(1.-smoothstep(arm*.2,arm+aa,abs(starCoord.x)));
        star*=uGlitterStars*step(hash21(id+gs+83.4),.18);
        float haloRadius=max(radius*uGlitterGlowRadius,.008);
        float halo=exp(-dot(d,d)/(haloRadius*haloRadius))
                   *(1.-smoothstep(.65,.9,distance))*uGlitterGlow;
        lights=max(lights,vec3(grain,star,halo)*alive*shimmer);
    }
    return lights;
}
// An ordered staggered lattice on a smoothly folded sheet, not random noise.
// Inverse mapping bends whole rows together. Derivative antialiasing keeps the
// small dots stable as density, aspect ratio and output resolution change.
vec2 flowingDots(vec2 coord, float pt, float seed) {
    vec2 z=rot(radians(uPatternRotation))*coord;
    float phase=seed*.037+uPatternSeed*.173;
    vec2 wave=z*uPatternFoldScale;
    float fold=sin(wave.y+sin(wave.x*.73+phase)+pt*.43+phase);
    float crossFold=sin(wave.x*.81+sin(wave.y*.67-phase)-pt*.37);
    z+=vec2(fold,crossFold)*uPatternWarp*.24;
    z+=pt*vec2(.035,-.023);
    float light=.5+.5*sin(wave.y*.8-wave.x*.35+fold*.9+phase+pt*.21);
    float shade=mix(1.,.12+.88*pow(light,.8),uPatternShading);
    float radius=uPatternSize*mix(1.,.58+.42*light,uPatternShading);
    vec2 g=z*uPatternDensity*.5;
    float aa=max(length(fwidth(g))*.35,.003);
    float dots=0.;
    // Nearest periodic column on each adjacent row: fixed three-sample cost,
    // including full-cell row offsets, without missing boundary dots.
    for(int y=-1;y<=1;y++) {
        float row=floor(g.y)+float(y);
        float shift=mod(row,2.)*uPatternStagger;
        vec2 d=vec2((fract(g.x-shift)-.5)/uPatternStretch,g.y-row-.5);
        float edge=length(d);
        dots=max(dots,1.-smoothstep(max(0.,radius*(1.-uPatternSoftness)-aa),radius+aa,edge));
    }
    // Fade unresolved lattice frequencies instead of generating hard moire.
    dots=mix(dots,clamp(3.14159265*radius*radius*uPatternStretch,0.,1.),
             smoothstep(.55,1.4,max(length(dFdx(g)),length(dFdy(g)))));
    return vec2(dots,shade);
}
// Paper-aligned fine mineral grains, inspired by the Calligraphic Shadow
// texture. Centers never move. Optional Calligraphic-style shimmer changes
// brightness only; the ink mask can move independently beneath the grains.
vec3 staticGlitterGrains(vec2 screen, float height, float seed) {
    vec2 g=screen*height/6.;
    vec2 cell=floor(g), f=fract(g);
    float gs=seed+uStaticSeed*.719+91.3;
    float aa=max(length(fwidth(g))*.55,.008);
    vec3 lights=vec3(0.);
    if(uStaticDensity<=0.) return lights;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) {
        vec2 id=cell+vec2(x,y);
        float h=hash21(id+gs), h2=hash21(id+gs+37.2);
        vec2 center=.18+.64*vec2(hash21(id+gs+11.),hash21(id+gs+23.));
        vec2 d=f-vec2(x,y)-center;
        float radius=uStaticSize/6.*mix(.4,1.,h2), distance=length(d);
        float grain=1.-smoothstep(max(0.,radius*(1.-uStaticSoftness)-aa),radius+aa,distance);
        vec2 starCoord=rot(radians(uStaticStarRotation))*d;
        float arm=min(radius*uStaticStarLength,.8), thickness=max(radius*.16,aa);
        float star=(1.-smoothstep(thickness,thickness+aa,abs(starCoord.x)))
                   *(1.-smoothstep(arm*.2,arm+aa,abs(starCoord.y)));
        star+=(1.-smoothstep(thickness,thickness+aa,abs(starCoord.y)))
              *(1.-smoothstep(arm*.2,arm+aa,abs(starCoord.x)));
        star*=uStaticStars*step(hash21(id+gs+83.4),.12);
        float haloRadius=max(radius*uStaticGlowRadius,.008);
        float halo=exp(-dot(d,d)/(haloRadius*haloRadius))
                   *(1.-smoothstep(.65,.9,distance))*uStaticGlow;
        float pulse=.5+.5*sin(uTime*uStaticTwinkleSpeed*6.2831853
                              +h2*31.4159265*uStaticShimmerRandom);
        float twinkle=uStaticShimmerFloor+(1.6-uStaticShimmerFloor)
                      *pow(pulse,uStaticShimmerContrast);
        float shimmer=mix(1.,twinkle,uStaticShimmer);
        lights=max(lights,vec3(grain,star,halo)*step(h,clamp(uStaticDensity,0.,1.))*shimmer);
    }
    return lights;
}

// Value noise with an analytic spatial gradient: curl is tangent to the
// smooth contour sheets, rather than a constant diagonal brush direction.
vec3 currentNoise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    vec2 s=f*f*(3.-2.*f), ds=6.*f*(1.-f);
    float a=hash21(i), b=hash21(i+vec2(1,0));
    float c=hash21(i+vec2(0,1)), d=hash21(i+vec2(1,1));
    return vec3(mix(mix(a,b,s.x),mix(c,d,s.x),s.y),
                ds.x*mix(b-a,d-c,s.y),ds.y*mix(c-a,d-b,s.x));
}

float radialBlend() { return uRadialEnabled>.5 ? uRadialAmount : 0.; }
vec3 radialPotential(vec2 p, float t, float seed) {
    float r=max(length(p),.001), core=max(uRadialCore,.05);
    vec2 outward=p/r;
    // Integer angular harmonics join exactly across -pi / +pi. Damping at
    // the origin removes the angular singularity without a center pinhole.
    float a=atan(p.y,p.x+.000001);
    vec2 angular=vec2(-p.y,p.x)/max(dot(p,p),.000001);
    float damp=1.-exp(-dot(p,p)/(core*core));
    vec2 dampGradient=2.*p/(core*core)*(1.-damp);
    float first=3.*a+r*uRadialSpiral*6.+seed+t*.14;
    float second=5.*a-r*uRadialSpiral*3.-seed*.7-t*.11;
    float wander=sin(first)+.45*sin(second);
    vec2 wanderGradient=cos(first)*(3.*angular+outward*uRadialSpiral*6.)
                      +.45*cos(second)*(5.*angular-outward*uRadialSpiral*3.);
    vec3 detail=currentNoise(p*uBrushScale+seed+t*vec2(.02,-.015));
    // Log-radius gives fine waves at the opening and broad flowing sheets at
    // the outside, avoiding a uniform radar/bullseye pattern.
    float frequency=uRadialRings*3.;
    float phase=log(1.+r/core)*frequency-t*uRadialSpeed*6.2831853
               +uRadialWarp*1.5*(damp*wander+.35*(detail.x-.5));
    vec2 gradient=outward*frequency/(core+r)+uRadialWarp*1.5*
                 (damp*wanderGradient+dampGradient*wander+.35*detail.yz*uBrushScale);
    return vec3(.5+.25*sin(phase),.25*cos(phase)*gradient);
}
vec3 currentPotential(vec2 p, float t, float seed) {
    float scale=uBrushScale;
    vec2 offset=vec2(seed*.37,seed*.71)+t*vec2(.045,-.037);
    vec3 a=currentNoise(p*scale+offset);
    vec3 b=currentNoise(rot(.67)*p*scale*1.87+offset*.73+13.7);
    vec2 grad=.76*a.yz*scale+.24*(transpose(rot(.67))*b.yz)*scale*1.87;
    return mix(vec3(.76*a.x+.24*b.x,grad),radialPotential(p,t,seed),radialBlend());
}
vec2 currentVelocity(vec2 p, float t, float seed) {
    vec3 n=currentPotential(p,t,seed);
    vec2 tangent=vec2(-n.z,n.y);
    float level=mix(.72,.32,uCoverage);
    // Converging, curling currents: wisps emerge from the dark cavities and
    // gather along the luminous sheets, instead of tracing uniform rings.
    vec2 current=tangent*(.15+uBrushCurl*.55)+n.yz*tanh((level-n.x)*12.)*1.4;
    vec2 drift=vec2(cos(radians(uDirection)),sin(radians(uDirection)));
    vec2 outward=p/max(length(p),.03);
    vec2 radiation=outward*(uRadialSpeed>=0. ? 1. : -1.)
                  +vec2(-outward.y,outward.x)*uRadialSpiral*.8;
    current=mix(current,radiation+current*.18,radialBlend());
    vec2 v=mix(drift,current,uParticleFlow);
    return v/max(length(v),.08);
}
vec2 currentCoordinates(vec2 p, float t, float seed) {
    vec2 direction=vec2(cos(radians(uDirection)),sin(radians(uDirection)));
    vec2 moving=p-direction*t*uDrift*.15;
    moving+=uWander*.18*vec2(sin(t*.53+seed),cos(t*.39+seed));
    vec2 q=flow(moving,t,seed);
    vec2 brush=q+uBrushCurl*.18*vec2(sin(q.y*3.+t*.23),cos(q.x*3.-t*.19));
    float r=length(p), anchor=1.-exp(-r*r/.04);
    vec2 softWarp=vec2(fbm(p*2.3+seed+t*.11),fbm(p*2.3-seed-t*.09+31.7))-.5;
    vec2 radial=p+softWarp*anchor*uTurbulence*uFlowAmount*uRadialWarp*.4;
    radial=rot(uSwirl*uFlowAmount*uBrushCurl*.2*anchor*sin(t*.27+seed))*radial;
    radial+=anchor*(uWander*.025*vec2(sin(t*.53+seed),cos(t*.39+seed))
                   -direction*t*uDrift*.025);
    return mix(brush,radial,radialBlend());
}
float softCurrent(vec2 p, float t, float seed) {
    float value=currentPotential(p,t,seed).x;
    float level=mix(.72,.32,uCoverage);
    float width=uBrushWidth*(.35+uBleed*.8);
    float ribbon=exp(-pow((value-level)/max(width,.004),2.));
    return pow(ribbon,uBrushContrast)*step(.0001,uCoverage);
}
float currentWisps(vec2 p, float t, float seed) {
    if(uParticleDensity<=0.) return 0.;
    vec2 q=p+uParticleJitter*.025*vec2(sin(p.y*17.+t),cos(p.x*13.-t*.7));
    float stepSize=.0012*(.35+uParticleTrail*(1.+uBrushLength*2.5));
    float frequency=260./max(uParticleSize,.3);
    float threshold=mix(.87,.12,uParticleDensity), total=0., weight=0.;
    // Symmetric bounded trails avoid feedback history and time-seek jumps.
    for(int side=0;side<2;side++) {
        vec2 point=q;
        for(int i=0;i<12;i++) {
            float w=1.-float(i)/13.;
            float sampleNoise=noise2(point*frequency+seed+t*vec2(.7,-.5));
            float particle=smoothstep(threshold,threshold+.08+.25*uParticleSoftness,sampleNoise);
            total+=particle*w; weight+=w;
            vec2 v=currentVelocity(point,t,seed);
            point+=(side==0 ? -1. : 1.)*v*stepSize;
        }
    }
    float strands=smoothstep(.08,.82,total/max(weight,.001));
    // Softness lowers strand contrast as well as smoothing each seed grain;
    // this keeps the default luminous/smoky rather than an etched ink texture.
    float fine=pow(strands,1.+uBrushContrast*.4)*.85;
    return mix(fine,.2+.55*fine,uParticleSoftness*.6);
}

void main() {
    vec2 uv=vUV.st;
    vec4 source=texture(sTD2DInputs[0],uv);
    if(uMix<=0.) { fragColor=TDOutputSwizzle(source); return; }
    float aspect=uTD2DInfos[0].res.z/max(uTD2DInfos[0].res.w,1.);
    vec2 screen=(uv-.5)*vec2(aspect,1.);
    vec2 p=rot(radians(uRotation))*(screen-uCenter)*uScale*2.;
    p.x/=max(uStretch,.25);
    float seed=uSeed*.719+7.31;
    float t=uTime*uFlowSpeed;
    vec2 direction=vec2(cos(radians(uDirection)),sin(radians(uDirection)));
    vec2 moving=p-direction*t*uDrift*.15;
    moving+=uWander*.18*vec2(sin(t*.53+seed),cos(t*.39+seed));
    vec2 q=flow(moving,t,seed);
    if(uBrushEnabled>.5) q=currentCoordinates(p,t,seed);
    float n=fbm(q*2.15+seed);
    float fine=fbm(q*11.3+seed);
    float bands=.5+.5*sin((q.x*.74+q.y*.56+n*2.6)*uFilaments);
    float signal=mix(n,.48*n+.52*bands,uMarbling);
    if(uBrushEnabled>.5) signal=mix(signal,.2+.8*softCurrent(q,t,seed),uBrushWeb);
    // A soft envelope preserves the breathing room of the ink-wash series.
    float envelope=exp(-dot(p*vec2(.72,1.),p*vec2(.72,1.))/(uSpread*uSpread*3.));
    envelope*=mix(1.,exp(-length(p)*.85/max(uSpread,.1)),radialBlend()*uRadialFalloff);
    float threshold=mix(.88,.08,uCoverage);
    float edgeNoise=(fine-.5)*(.05+.14*uBleed);
    float width=.018+.18*uBleed;
    float field=signal*envelope+edgeNoise;
    float wet=smoothstep(threshold-width,threshold+width,field)*step(.0001,uCoverage);
    float wash=smoothstep(threshold-width*2.5-.09,threshold+.1,field)*step(.0001,uCoverage);
    if(uBrushEnabled>.5) {
        float ribbon=softCurrent(q,t,seed)*envelope;
        wet=mix(wet,pow(ribbon,1.5)*(.65+.35*bands*uMarbling),uBrushWeb);
        wash=mix(wash,pow(ribbon,.6)*envelope,uBrushWeb);
    }
    float pool=exp(-abs(field-threshold)/(width*.28+.006))*wash;
    vec2 pixel=uv*uTD2DInfos[0].res.zw;
    float speck=hash21(floor(pixel)+seed);
    float fibers=noise2(q*vec2(480.,36.)+seed);
    float broken=mix(1.,smoothstep(.23,.8,fibers),uDryBrush);
    float granule=mix(1.,.4+.6*speck,uGranulation);
    float ink=clamp(wet*(.6+.4*signal)+pool*uEdge*.65,0.,1.)*broken*granule;
    float paperNoise=fbm(screen*40.*uPaperGrain+19.7);
    float paperFiber=noise2(screen*vec2(700.,180.)*uPaperGrain);
    float paperTone=1.+uPaperTexture*((paperNoise-.5)*.16+(paperFiber-.5)*.12);
    float rim=smoothstep(.2,.72,length((uv-.5)*vec2(1.,1.2)));
    vec3 paper=clamp(uPaperColor.rgb*paperTone*(1.-uVignette*rim*.3),0.,1.);
    float atmosphere=radialBlend()*uRadialAtmosphere;
    float vertical=smoothstep(-1.2,1.2,p.y);
    vec3 ambient=mix(uPaperColor.rgb,uWashColor.rgb,vertical*.65);
    ambient=mix(ambient,uInkColor.rgb,vertical*vertical*.8);
    float opening=exp(-dot(p,p)/max(uRadialCore*uRadialCore*8.,.001));
    ambient=mix(ambient,uInkColor.rgb,opening*.82);
    paper=mix(paper,ambient*paperTone*(1.-uVignette*rim*.3),atmosphere);
    vec4 result=vec4(paper*uPaperColor.a,uPaperColor.a);
    if(uBackground>.5 && uBackground<1.5) result=vec4(source.rgb*source.a,source.a);
    if(uBackground>1.5) result=vec4(0.);
    vec4 fieldBackground=result;
    if(uParticleFieldEnabled>.5) result=vec4(0.);
    if(uLiquidEnabled>.5) {
        result=overInk(result,uWashColor,wash*uWashAmount*.64);
        result=overInk(result,uInkColor,ink*uInkAmount);
    }
    float particleSurface=0.;
    if(uParticlesEnabled>.5 && uParticleAmount>0.) {
        // Particle clock is independent; zero freezes grains even while ink moves.
        float pt=uTime*uParticleSpeed;
        vec2 pq=mix(p,flow(p,pt,seed),uParticleFlow);
        float particleMask=mix(wash,envelope,uParticleSpread);
        if(uBrushEnabled>.5) pq=mix(p,currentCoordinates(p,pt,seed),uParticleFlow);
        float dots=grains(pq,pt,seed);
        if(uBrushEnabled>.5) {
            float wisps=currentWisps(pq,pt,seed);
            dots=mix(dots,wisps,uBrushFibers);
            float current=softCurrent(pq,pt,seed)*envelope;
            particleMask=mix(particleMask,mix(pow(current,.5),envelope,uParticleSpread),uBrushWeb);
        }
        particleSurface=dots*particleMask*uParticleAmount*uParticleColor.a;
        result=overInk(result,uParticleColor,dots*particleMask*uParticleAmount);
    }
    if(uBrushEnabled>.5 && uLiquidEnabled>.5) {
        // Premultiplied emission supplies the reference's bright soft cores;
        // alpha still comes from the liquid and remains zero for empty layers.
        float core=pow(wet,3.)*uInkAmount*uInkColor.a*uBrushGlow*3.;
        float haze=pow(wash,1.8)*uWashAmount*uWashColor.a*uBrushHaze;
        result.rgb+=uInkColor.rgb*core+uWashColor.rgb*haze;
    }
    if(uLiquidEnabled>.5 && radialBlend()>0. && uRadialGlow>0.) {
        float core=exp(-dot(p,p)/max(uRadialCore*uRadialCore,.001));
        vec4 light=vec4(uInkColor.rgb*(1.+uRadialGlow),uInkColor.a);
        result=overInk(result,light,core*uRadialGlow*uInkAmount*radialBlend());
    }
    // Dot pattern layer (after module lighting, before both glitter layers).
    float patternSurface=0.;
    if(uPatternEnabled>.5 && uPatternAmount>0.) {
        float patternTime=uTime*uPatternSpeed;
        vec2 patternCoord=mix(p,flow(p,patternTime,seed),uPatternFlow);
        if(uBrushEnabled>.5) patternCoord=mix(p,currentCoordinates(p,patternTime,seed),uPatternFlow);
        vec2 dots=flowingDots(patternCoord,patternTime,seed);
        float inkSurface=uLiquidEnabled>.5 ? ink*uInkAmount*uInkColor.a : 0.;
        float washSurface=uLiquidEnabled>.5 ? wash*uWashAmount*uWashColor.a*.64 : 0.;
        float carrier=1.;
        if(uPatternSurface>.5 && uPatternSurface<1.5) carrier=inkSurface;
        else if(uPatternSurface<2.5 && uPatternSurface>1.5) carrier=washSurface;
        else if(uPatternSurface<3.5 && uPatternSurface>2.5) carrier=particleSurface;
        else if(uPatternSurface>3.5) carrier=max(max(inkSurface,washSurface),particleSurface);
        vec4 patternBase=result;
        if(uPatternMode>.5) {
            patternBase=vec4(uPatternBackground.rgb*uPatternBackground.a,uPatternBackground.a);
            if(uParticleFieldEnabled>.5) {
                fieldBackground=mix(fieldBackground,patternBase,uPatternAmount);
                patternBase=vec4(0.);
            }
        }
        vec4 patterned=overInk(patternBase,vec4(uPatternColor.rgb*dots.y,uPatternColor.a),dots.x*carrier);
        result=mix(result,patterned,uPatternAmount);
        patternSurface=dots.x*carrier*uPatternColor.a*uPatternAmount;
    }
    if(uGlitterEnabled>.5 && uGlitterAmount>0. && uGlitterBrightness>0.) {
        float inkSurface=uLiquidEnabled>.5 ? ink*uInkAmount*uInkColor.a : 0.;
        float washSurface=uLiquidEnabled>.5 ? wash*uWashAmount*uWashColor.a*.64 : 0.;
        float carrier=max(max(max(inkSurface,washSurface),particleSurface),patternSurface);
        if(uGlitterSurface<.5) carrier=inkSurface;
        else if(uGlitterSurface<1.5) carrier=washSurface;
        else if(uGlitterSurface<2.5) carrier=particleSurface;
        else if(uGlitterSurface>3.5) carrier=patternSurface;
        carrier=mix(carrier,envelope,uGlitterSpread);
        float surface=smoothstep(uGlitterThreshold-uGlitterEdge,
                                 uGlitterThreshold+uGlitterEdge,carrier)*step(.00001,carrier);
        vec3 lights=glitterGrains(screen,uTD2DInfos[0].res.w,seed);
        float strength=surface*(lights.x+lights.y*.6+lights.z*.2)*uGlitterAmount;
        vec4 highlight=vec4(uGlitterColor.rgb*uGlitterBrightness,uGlitterColor.a);
        result=overInk(result,highlight,strength);
    }
    if(uStaticEnabled>.5 && uStaticAmount>0. && uStaticBrightness>0.) {
        float inkSurface=uLiquidEnabled>.5 ? ink*uInkAmount*uInkColor.a : 0.;
        float washSurface=uLiquidEnabled>.5 ? wash*uWashAmount*uWashColor.a*.64 : 0.;
        float carrier=max(max(max(inkSurface,washSurface),particleSurface),patternSurface);
        if(uStaticSurface<.5) carrier=inkSurface;
        else if(uStaticSurface<1.5) carrier=washSurface;
        else if(uStaticSurface<2.5) carrier=particleSurface;
        else if(uStaticSurface>3.5) carrier=patternSurface;
        carrier=mix(carrier,envelope,uStaticSpread);
        float surface=smoothstep(uStaticThreshold-uStaticEdge,
                                 uStaticThreshold+uStaticEdge,carrier)*step(.00001,carrier);
        vec3 lights=staticGlitterGrains(screen,uTD2DInfos[0].res.w,seed);
        result=overInk(result,vec4(uStaticColor.rgb*uStaticBrightness,uStaticColor.a),
                       surface*(lights.x+lights.y*.6+lights.z*.2)*uStaticAmount);
    }
    // Convert the completed foreground, including wisps, glow and glitter.
    // Off takes the untouched legacy path, including its palette/background.
    if(uParticleFieldEnabled>.5) {
        vec2 points=movingFieldGrains(screen,seed);
        result*=vec4(vec3(points.y),points.x);
        result+=fieldBackground*(1.-result.a);
    }
    // Public TOP contract uses straight alpha; transparent background is usable
    // with an Over TOP and never carries hidden paper RGB at alpha zero.
    result.rgb=result.a>1e-6 ? result.rgb/result.a : vec3(0.);
    fragColor=TDOutputSwizzle(mix(source,result,clamp(uMix,0.,1.)));
}
