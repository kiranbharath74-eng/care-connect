import React, { Suspense, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float } from '@react-three/drei';

function MedicalCapsule({ position, color, speed = 1.5 }) {
  const ref = useRef();
  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.x = state.clock.getElapsedTime() * 0.4;
      ref.current.rotation.z = state.clock.getElapsedTime() * 0.25;
    }
  });
  return (
    <Float speed={speed} floatIntensity={0.6} rotationIntensity={0.5}>
      <mesh ref={ref} position={position}>
        <capsuleGeometry args={[0.18, 0.42, 8, 16]} />
        <meshStandardMaterial color={color} roughness={0.2} metalness={0.3} transparent opacity={0.72} />
      </mesh>
    </Float>
  );
}

function MedicalCross({ position }) {
  const ref = useRef();
  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.y = state.clock.getElapsedTime() * 0.5;
    }
  });
  return (
    <Float speed={1.8} floatIntensity={0.5}>
      <group ref={ref} position={position}>
        <mesh>
          <boxGeometry args={[0.14, 0.48, 0.14]} />
          <meshStandardMaterial color="#2dd4bf" emissive="#0d9488" emissiveIntensity={0.4} transparent opacity={0.75} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.48, 0.14, 0.14]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.4} transparent opacity={0.75} />
        </mesh>
      </group>
    </Float>
  );
}

export default function FloatingMedicalScene3D({ lowDataMode = false }) {
  if (lowDataMode) return null;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-60">
      <Suspense fallback={null}>
        <Canvas camera={{ position: [0, 0, 6], fov: 45 }} dpr={[1, 1.25]}>
          <ambientLight intensity={0.8} />
          <directionalLight position={[5, 5, 5]} intensity={1.2} />
          <MedicalCapsule position={[-2.6, 1.5, -1]} color="#38bdf8" speed={1.4} />
          <MedicalCapsule position={[2.7, -1.4, -0.5]} color="#10b981" speed={1.7} />
          <MedicalCross position={[-2.4, -1.5, 0]} />
          <MedicalCross position={[2.4, 1.6, -0.6]} />
        </Canvas>
      </Suspense>
    </div>
  );
}
