import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Line, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

const ORBIT_NODES: Array<{
  pos: [number, number, number];
  color: string;
  size: number;
}> = [
  { pos: [1.65, 0.55, 0.45], color: "#38BDF8", size: 0.13 },
  { pos: [-1.5, 0.8, -0.4], color: "#F59E0B", size: 0.12 },
  { pos: [0.45, -1.55, 0.9], color: "#34D399", size: 0.11 },
  { pos: [-0.9, -1.2, 1.15], color: "#38BDF8", size: 0.1 },
  { pos: [1.15, -0.75, -1.2], color: "#A78BFA", size: 0.11 },
  { pos: [-1.35, 0.15, 1.2], color: "#34D399", size: 0.09 },
  { pos: [0.25, 1.65, -0.7], color: "#F59E0B", size: 0.11 },
];

function ConstellationMesh() {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const starPositions = useMemo(() => {
    const pts: number[] = [];
    for (let i = 0; i < 160; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 160);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = 3.2 + (i % 5) * 0.18;
      pts.push(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta),
        r * Math.cos(phi)
      );
    }
    return new Float32Array(pts);
  }, []);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.18;
      groupRef.current.rotation.x = Math.sin(Date.now() * 0.0003) * 0.12;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.25;
    }
  });

  return (
    <group ref={groupRef}>
      <Float speed={1.5} rotationIntensity={0.25} floatIntensity={0.35}>
        {/* Inner glowing icosahedral core */}
        <mesh>
          <icosahedronGeometry args={[0.78, 1]} />
          <meshStandardMaterial
            color="#38BDF8"
            emissive="#0EA5E9"
            emissiveIntensity={0.45}
            wireframe
          />
        </mesh>

        <mesh>
          <icosahedronGeometry args={[0.52, 0]} />
          <meshStandardMaterial
            color="#0F172A"
            metalness={0.85}
            roughness={0.2}
          />
        </mesh>
      </Float>

      {/* Orbital gyro ring */}
      <mesh ref={ringRef} rotation={[Math.PI / 3, 0.3, 0]}>
        <torusGeometry args={[1.45, 0.015, 12, 80]} />
        <meshStandardMaterial
          color="#F59E0B"
          emissive="#F59E0B"
          emissiveIntensity={0.5}
        />
      </mesh>

      {/* Concept nodes + connecting filaments */}
      {ORBIT_NODES.map((node, idx) => (
        <group key={idx}>
          <Line
            points={[
              [0, 0, 0],
              node.pos,
            ]}
            color={node.color}
            lineWidth={1}
            transparent
            opacity={0.4}
          />
          <mesh position={node.pos}>
            <sphereGeometry args={[node.size, 20, 20]} />
            <meshStandardMaterial
              color={node.color}
              emissive={node.color}
              emissiveIntensity={0.55}
              roughness={0.2}
              metalness={0.4}
            />
          </mesh>
        </group>
      ))}

      {/* Ambient star dust */}
      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[starPositions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial color="#7DD3FC" size={0.035} transparent opacity={0.55} />
      </points>
    </group>
  );
}

export default function KnowledgeOrb() {
  return (
    <div className="w-full h-full">
      <Canvas camera={{ position: [0, 0.3, 4.7], fov: 44 }} dpr={[1, 2]}>
        <ambientLight intensity={0.6} />
        <pointLight position={[4, 4, 4]} intensity={1.8} color="#38BDF8" />
        <pointLight position={[-4, -3, 2]} intensity={1.1} color="#F59E0B" />
        <ConstellationMesh />
        <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.5} />
      </Canvas>
    </div>
  );
}
