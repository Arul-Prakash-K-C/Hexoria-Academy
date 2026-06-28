import React, { useRef, useState, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { 
    Float, 
    Environment, 
    ContactShadows, 
    PerspectiveCamera,
    Sphere,
    Torus,
    Sparkles,
} from '@react-three/drei';
import * as THREE from 'three';

function RigidBody({ children, ...props }) {
    const ref = useRef();
    useFrame((state) => {
        const t = state.clock.getElapsedTime();
        ref.current.rotation.x = THREE.MathUtils.lerp(ref.current.rotation.x, Math.cos(t / 8) / 15 + state.mouse.y / 10, 0.05);
        ref.current.rotation.y = THREE.MathUtils.lerp(ref.current.rotation.y, Math.sin(t / 8) / 15 + state.mouse.x / 10, 0.05);
        ref.current.position.y = THREE.MathUtils.lerp(ref.current.position.y, Math.sin(t / 4) / 10, 0.05);
    });
    return <group ref={ref} {...props}>{children}</group>;
}

function FloatingCube({ color, ...props }) {
    const mesh = useRef();
    const [hovered, setHover] = useState(false);

    useFrame((state) => {
        const t = state.clock.getElapsedTime();
        if (mesh.current) {
            mesh.current.rotation.x += 0.003;
            mesh.current.rotation.y += 0.004;
            mesh.current.position.y += Math.sin(t + (props.index || 0)) * 0.001;
        }
    });

    return (
        <Float speed={1.5} rotationIntensity={0.5} floatIntensity={1.5}>
            <mesh 
                ref={mesh}
                {...props}
                onPointerOver={() => setHover(true)}
                onPointerOut={() => setHover(false)}
            >
                <boxGeometry args={[1, 1, 1]} />
                <meshStandardMaterial 
                    color={color || '#111'} 
                    metalness={0.9} 
                    roughness={0.1} 
                    emissive={color}
                    emissiveIntensity={hovered ? 2 : 0.5}
                />
            </mesh>
        </Float>
    );
}

function GlassPanel({ ...props }) {
    return (
        <Float speed={2} rotationIntensity={1} floatIntensity={2}>
            <mesh {...props}>
                <boxGeometry args={[1.5, 0.1, 1.5]} />
                <meshPhysicalMaterial 
                    thickness={0.5} 
                    roughness={0} 
                    transmission={1} 
                    ior={1.2} 
                    transparent 
                    opacity={0.5} 
                    color="#ffffff" 
                />
            </mesh>
        </Float>
    );
}

function Scene() {
    return (
        <>
            <PerspectiveCamera makeDefault position={[0, 0, 12]} fov={40} />
            
            <ambientLight intensity={0.2} />
            <spotLight position={[15, 20, 5]} angle={0.3} penumbra={1} intensity={1} castShadow />
            <pointLight position={[-10, -5, 5]} color="#6C4CF1" intensity={2} />
            <pointLight position={[10, 5, 2]} color="#00C2A8" intensity={1.5} />
            
            <RigidBody>
                <group scale={1.2}>
                    {/* Energy Core */}
                    <Sphere args={[0.8, 32, 32]} position={[0, 0, 0]}>
                        <meshStandardMaterial 
                            color="#6C4CF1" 
                            emissive="#6C4CF1" 
                            emissiveIntensity={5} 
                        />
                    </Sphere>
                    
                    {/* Floating Rings */}
                    <Float speed={3} rotationIntensity={2} floatIntensity={1}>
                        <Torus args={[2.5, 0.02, 16, 100]} rotation={[Math.PI / 2, 0, 0]}>
                            <meshStandardMaterial color="#00C2A8" emissive="#00C2A8" emissiveIntensity={2} />
                        </Torus>
                    </Float>
                    <Float speed={2.5} rotationIntensity={1.5} floatIntensity={0.5}>
                        <Torus args={[3, 0.01, 16, 100]} rotation={[0, Math.PI / 4, 0]}>
                            <meshStandardMaterial color="#6C4CF1" emissive="#6C4CF1" emissiveIntensity={1.5} />
                        </Torus>
                    </Float>
                </group>

                {/* Scattered Elements */}
                <FloatingCube index={1} position={[-4, 3, -2]} color="#6C4CF1" scale={0.6} />
                <FloatingCube index={2} position={[5, -2, 1]} color="#00C2A8" scale={0.4} />
                <FloatingCube index={3} position={[-2, -4, 3]} color="#8B5CF6" scale={0.5} />
                
                <GlassPanel position={[-3, -2, 0]} rotation={[0.5, 0.5, 0]} />
                <GlassPanel position={[4, 2, -1]} rotation={[-0.5, -0.5, 0.5]} />

                <Sparkles count={100} scale={20} size={1} speed={0.4} opacity={0.3} color="#ffffff" />
            </RigidBody>

            <Suspense fallback={null}>
                <Environment preset="city" />
            </Suspense>
            <ContactShadows position={[0, -6, 0]} opacity={0.3} scale={30} blur={2.5} far={10} />
        </>
    );
}

export default function CinematicHero() {
    return (
        <div className="cinematic-hero-container">
            <Canvas 
                shadows 
                dpr={[1, 2]} 
                gl={{ antialias: true }}
                camera={{ position: [0, 0, 15], fov: 35 }}
            >
                <color attach="background" args={['#05050a']} />
                <Suspense fallback={null}>
                    <Scene />
                </Suspense>
            </Canvas>
        </div>
    );
}
