import React, { useRef, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Sparkles, RoundedBox, Edges, Environment } from '@react-three/drei';
import * as THREE from 'three';

const globalMouse = { x: 0, y: 0 };

const Web3Cube = ({ position, rotation, scale, edgeColor, faceColor, floatSpeed = 1, floatIntensity = 1 }) => {
  return (
    <Float speed={floatSpeed} rotationIntensity={0.8} floatIntensity={floatIntensity}>
      <RoundedBox args={[1, 1, 1]} radius={0.12} smoothness={4} position={position} rotation={rotation} scale={scale}>
        {/* Glossy highly reflective metallic surface */}
        <meshStandardMaterial 
          color={faceColor} 
          roughness={0.1} 
          metalness={0.9}
          envMapIntensity={2.5}
        />
        {/* Neon edge glow */}
        <Edges scale={1} threshold={15} color={edgeColor} />
      </RoundedBox>
    </Float>
  );
};

const Web3CubeSystem = () => {
  const group = useRef();

  useFrame((state, delta) => {
    if (!group.current) return;

    // Apply continuous, faster cinematic rotation (no hover needed)
    group.current.rotation.y += delta * 0.2;
    group.current.rotation.z += delta * 0.1;

    // Lightweight parallax effect based on cursor
    const targetX = (globalMouse.x * Math.PI) / 16;
    const targetY = (globalMouse.y * Math.PI) / 16;

    // Smooth lerping for elegant inertia
    group.current.rotation.x += 0.04 * (targetY - group.current.rotation.x);
    group.current.position.x += 0.04 * (targetX - group.current.position.x);
    group.current.position.y += 0.04 * (-targetY - group.current.position.y);
  });

  return (
    <group ref={group}>
      {/* 1. Center piece - Graphite Chrome */}
      <Web3Cube 
        position={[0, 0, 0]} 
        scale={1.4} 
        rotation={[Math.PI / 4, Math.PI / 4, 0]} 
        faceColor="#2A2A35" 
        edgeColor="#00E5FF" 
        floatSpeed={2.2}
        floatIntensity={0.5}
      />

      {/* 2. Top Right - Silver Purple */}
      <Web3Cube 
        position={[2.0, 1.2, -1]} 
        scale={0.7} 
        rotation={[Math.PI / 3, Math.PI / 6, 0]} 
        faceColor="#3B3B4F" 
        edgeColor="#B533FF" 
        floatSpeed={2.8}
        floatIntensity={1.2}
      />

      {/* 3. Bottom Left - Dark Pink */}
      <Web3Cube 
        position={[-1.8, -1.2, 0.5]} 
        scale={0.6} 
        rotation={[Math.PI / 6, Math.PI / 3, 0]} 
        faceColor="#1F1F2E" 
        edgeColor="#FF33A1" 
        floatSpeed={3.2}
        floatIntensity={1.5}
      />

      {/* 4. Top Left - Warm Chrome */}
      <Web3Cube 
        position={[-1.5, 1.4, -1.2]} 
        scale={0.45} 
        rotation={[Math.PI / 8, Math.PI / 4, 0]} 
        faceColor="#2E2E3A" 
        edgeColor="#FFB800" 
        floatSpeed={2.5}
        floatIntensity={1.8}
      />

      {/* 5. Bottom Right - Teal Reflection */}
      <Web3Cube 
        position={[1.5, -1.6, -0.8]} 
        scale={0.55} 
        rotation={[Math.PI / 2, Math.PI / 5, Math.PI / 4]} 
        faceColor="#242436" 
        edgeColor="#4C8BF5" 
        floatSpeed={3.0}
        floatIntensity={1.3}
      />
    </group>
  );
};

export default function HeroScene() {
  useEffect(() => {
    const handleMouseMove = (e) => {
      globalMouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      globalMouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    // Use passive listener for better scroll/mouse performance
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  return (
    <div style={{ width: '100%', height: '100%', position: 'absolute', top: 0, right: 0, zIndex: 1 }}>
      <Canvas
        camera={{ position: [0, 0, 7], fov: 45 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        dpr={[1, 1.5]} // Cap rendering resolution to prevent lag on 4K/retina displays
      >
        {/* Baked Image-based Lighting (IBL) for ultra-realistic chrome reflections */}
        <Environment preset="city" />

        {/* Strong Ambient Fill Light so shadows are never pure black */}
        <ambientLight intensity={1.5} color="#e2d8ff" />
        
        {/* Strong Cinematic Lighting Setup */}
        <directionalLight position={[5, 10, 5]} intensity={3.5} color="#ffffff" /> {/* Top Highlight */}
        <directionalLight position={[10, 0, -5]} intensity={2.5} color="#00E5FF" /> {/* Cyan Rim */}
        <directionalLight position={[-10, -5, 5]} intensity={2.5} color="#B533FF" /> {/* Purple Side Glow */}
        
        <Web3CubeSystem />

        {/* Minimal Particles */}
        <Sparkles count={20} scale={12} size={1.2} speed={0.3} opacity={0.4} color="#B533FF" />
        <Sparkles count={15} scale={10} size={0.8} speed={0.4} opacity={0.5} color="#00E5FF" />
      </Canvas>
    </div>
  );
}
