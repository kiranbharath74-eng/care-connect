import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import * as THREE from 'three';

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function HeartMesh() {
  const groupRef = useRef();
  const sparkRef = useRef();

  const heartGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.75);
    shape.bezierCurveTo(0.95, -0.15, 1.15, 0.7, 0.55, 1.0);
    shape.bezierCurveTo(0.18, 1.18, 0, 0.85, 0, 0.65);
    shape.bezierCurveTo(0, 0.85, -0.18, 1.18, -0.55, 1.0);
    shape.bezierCurveTo(-1.15, 0.7, -0.95, -0.15, 0, -0.75);

    const extrudeSettings = {
      depth: 0.34,
      bevelEnabled: true,
      bevelSegments: 6,
      steps: 2,
      bevelSize: 0.14,
      bevelThickness: 0.16,
    };
    const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    geo.center();
    return geo;
  }, []);

  const ecgCurve = useMemo(() => {
    return new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.35, 0.0, 0.42),
      new THREE.Vector3(-0.7, 0.0, 0.44),
      new THREE.Vector3(-0.45, 0.14, 0.46),
      new THREE.Vector3(-0.28, -0.16, 0.46),
      new THREE.Vector3(-0.1, 0.52, 0.48),
      new THREE.Vector3(0.08, -0.45, 0.48),
      new THREE.Vector3(0.26, 0.25, 0.46),
      new THREE.Vector3(0.45, 0.0, 0.44),
      new THREE.Vector3(1.35, 0.0, 0.42),
    ]);
  }, []);

  const ecgGeometry = useMemo(() => {
    return new THREE.TubeGeometry(ecgCurve, 64, 0.035, 10, false);
  }, [ecgCurve]);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.6) * 0.45 + t * 0.35;
      const beat = 1 + Math.sin(t * 3.4) * 0.035;
      groupRef.current.scale.set(beat, beat, beat);
    }
    if (sparkRef.current) {
      const pos = ecgCurve.getPointAt((t * 0.38) % 1);
      sparkRef.current.position.copy(pos);
    }
  });

  return (
    <Float speed={2.2} rotationIntensity={0.25} floatIntensity={0.35}>
      <group ref={groupRef}>
        {/* Main glossy glass heart */}
        <mesh geometry={heartGeometry} castShadow>
          <meshPhysicalMaterial
            color="#0ea5e9"
            emissive="#0369a1"
            emissiveIntensity={0.35}
            roughness={0.14}
            metalness={0.22}
            clearcoat={1}
            clearcoatRoughness={0.1}
            transmission={0.25}
            thickness={0.8}
          />
        </mesh>

        {/* Inner teal medical plus (+) */}
        <group position={[0, 0.08, 0.36]}>
          <mesh>
            <boxGeometry args={[0.18, 0.56, 0.1]} />
            <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.55} roughness={0.2} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.56, 0.18, 0.1]} />
            <meshStandardMaterial color="#2dd4bf" emissive="#0d9488" emissiveIntensity={0.55} roughness={0.2} />
          </mesh>
        </group>

        {/* 3D ECG heartbeat line */}
        <mesh geometry={ecgGeometry}>
          <meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={0.95} roughness={0.15} />
        </mesh>

        {/* Traveling pulse orb */}
        <mesh ref={sparkRef}>
          <sphereGeometry args={[0.075, 16, 16]} />
          <meshStandardMaterial color="#ffffff" emissive="#34d399" emissiveIntensity={1.6} />
        </mesh>
      </group>
    </Float>
  );
}

export function CareConnectLogoSVG({ size = 56 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      aria-label="CARE CONNECT Logo"
      className="drop-shadow-md shrink-0"
    >
      <defs>
        <linearGradient id="ccHeartGrad" x1="10" y1="10" x2="90" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1d4ed8" />
          <stop offset="50%" stopColor="#06b6d4" />
          <stop offset="100%" stopColor="#10b981" />
        </linearGradient>
      </defs>
      <path
        d="M50 86C50 86 14 62 14 35C14 21 25 12 37 12C44 12 48 16 50 20C52 16 56 12 63 12C75 12 86 21 86 35C86 62 50 86 50 86Z"
        fill="url(#ccHeartGrad)"
      />
      <rect x="45" y="25" width="10" height="28" rx="3" fill="white" fillOpacity="0.92" />
      <rect x="36" y="34" width="28" height="10" rx="3" fill="white" fillOpacity="0.92" />
      <path
        d="M12 52 H32 L38 42 L44 62 L51 32 L58 58 L64 46 L70 52 H88"
        stroke="#e0f2fe"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function hasWebGLSupport() {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

export default function CareConnectLogo3D({
  size = 160,
  lowDataMode = false,
  showWordmark = false,
  darkText = false,
}) {
  const [webglOk, setWebglOk] = useState(false);

  useEffect(() => {
    setWebglOk(hasWebGLSupport());
  }, []);

  const fallback = (
    <div className="flex items-center justify-center" style={{ width: size, height: size }}>
      <CareConnectLogoSVG size={Math.round(size * 0.72)} />
    </div>
  );

  return (
    <div className="inline-flex items-center gap-3 select-none">
      {lowDataMode || !webglOk ? (
        fallback
      ) : (
        <div style={{ width: size, height: size }} className="relative">
          <WebGLErrorBoundary fallback={fallback}>
            <Suspense fallback={fallback}>
              <Canvas camera={{ position: [0, 0, 3.3], fov: 42 }} dpr={[1, 1.5]}>
                <ambientLight intensity={0.75} />
                <directionalLight position={[4, 5, 5]} intensity={1.6} color="#ffffff" />
                <pointLight position={[-4, -2, 3]} intensity={1.2} color="#2dd4bf" />
                <pointLight position={[3, 2, -2]} intensity={0.8} color="#38bdf8" />
                <HeartMesh />
              </Canvas>
            </Suspense>
          </WebGLErrorBoundary>
        </div>
      )}

      {showWordmark && (
        <div className="leading-tight">
          <span
            className={`font-display font-extrabold tracking-tight text-xl block ${
              darkText
                ? 'bg-gradient-to-r from-care-navy via-care-royal to-care-teal bg-clip-text text-transparent'
                : 'text-white'
            }`}
          >
            CARE CONNECT
          </span>
          <span className={`text-[11px] font-medium tracking-wide ${darkText ? 'text-slate-500' : 'text-cyan-200'}`}>
            Rural Digital Healthcare
          </span>
        </div>
      )}
    </div>
  );
}
