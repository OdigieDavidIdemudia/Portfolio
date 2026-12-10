/**
 * Scene3D.jsx - Ambient three.js layer behind the terminal.
 *
 * The terminal stays the interface; this only adds depth:
 *  - a drifting particle field (amber/cyan) for atmosphere
 *  - a wireframe core that turns slowly
 *  - the "DIO" mark, built as a 3D point cloud from a 5x7 bitmap,
 *    floating in the right-hand margin where the terminal text does not reach
 *
 * Pointer parallax comes from a window listener rather than R3F events,
 * because the canvas is pointer-events: none so it never blocks the shell.
 */

import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const AMBER = new THREE.Color('#ffb000');
const CYAN = new THREE.Color('#5fd4d6');

const GLYPHS = {
    D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
    I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
    O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
};

const CELL = 0.135;
const SUB = 2;      // sub-points per bitmap cell
const GAP = 2;      // empty cells between letters
const WORD = ['D', 'I', 'O'];

function buildWordGeometry() {
    const positions = [];
    const cols = WORD.length * 5 + (WORD.length - 1) * GAP;
    WORD.forEach((letter, li) => {
        GLYPHS[letter].forEach((row, r) => {
            [...row].forEach((bit, c) => {
                if (bit !== '1') return;
                for (let sy = 0; sy < SUB; sy += 1) {
                    for (let sx = 0; sx < SUB; sx += 1) {
                        const col = li * (5 + GAP) + c + (sx + 0.5) / SUB;
                        const line = r + (sy + 0.5) / SUB;
                        positions.push(
                            (col - cols / 2) * CELL,
                            (3.5 - line) * CELL * 1.3,
                            (Math.random() - 0.5) * 0.07,
                        );
                    }
                }
            });
        });
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    return geo;
}

function buildStarGeometry(count = 620) {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
        positions[i * 3] = (Math.random() - 0.5) * 16;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 10;
        positions[i * 3 + 2] = -1 - Math.random() * 6;
        const c = Math.random() > 0.72 ? CYAN : AMBER;
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
}

function Starfield({ animate, pointer }) {
    const ref = useRef(null);
    const geo = useMemo(() => buildStarGeometry(), []);

    useFrame((state) => {
        if (!animate || !ref.current) return;
        const t = state.clock.elapsedTime;
        ref.current.rotation.y = t * 0.008 + pointer.current.x * 0.045;
        ref.current.rotation.x = pointer.current.y * 0.03;
        ref.current.position.y = Math.sin(t * 0.05) * 0.12;
    });

    useEffect(() => () => geo.dispose(), [geo]);

    return (
        <points ref={ref} geometry={geo} frustumCulled={false}>
            <pointsMaterial
                size={0.028}
                vertexColors
                transparent
                opacity={0.55}
                sizeAttenuation
                depthWrite={false}
                blending={THREE.AdditiveBlending}
            />
        </points>
    );
}

function Sigil({ animate, pointer }) {
    const group = useRef(null);
    const core = useRef(null);
    const ring = useRef(null);
    const geo = useMemo(() => buildWordGeometry(), []);
    const { viewport } = useThree();
    const wide = viewport.width >= 7;

    useFrame((state) => {
        if (!animate) return;
        const t = state.clock.elapsedTime;
        if (group.current) {
            group.current.rotation.y = Math.sin(t * 0.18) * 0.32 + pointer.current.x * 0.18;
            group.current.rotation.x = -0.05 + pointer.current.y * 0.1;
        }
        if (core.current) {
            core.current.rotation.y = t * 0.09;
            core.current.rotation.x = t * 0.04;
        }
        if (ring.current) {
            ring.current.rotation.z = t * 0.05;
            ring.current.rotation.x = 1.2 + Math.sin(t * 0.14) * 0.1;
        }
    });

    useEffect(() => () => geo.dispose(), [geo]);

    if (!wide) return null;

    return (
        <group
            ref={group}
            position={[viewport.width * 0.35, viewport.height * 0.3, -1]}
            scale={0.55}
        >
            <mesh ref={core} position={[0, 0, -0.9]}>
                <icosahedronGeometry args={[1.5, 1]} />
                <meshBasicMaterial
                    color="#ffb000"
                    wireframe
                    transparent
                    opacity={0.05}
                    depthWrite={false}
                />
            </mesh>
            <mesh ref={ring} position={[0, 0, -0.9]} rotation={[1.2, 0, 0]}>
                <torusGeometry args={[1.8, 0.004, 6, 96]} />
                <meshBasicMaterial color="#5fd4d6" transparent opacity={0.16} depthWrite={false} />
            </mesh>
            <points geometry={geo} frustumCulled={false}>
                <pointsMaterial
                    size={0.045}
                    color="#ffd166"
                    transparent
                    opacity={0.3}
                    sizeAttenuation
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                />
            </points>
        </group>
    );
}

function Scene({ animate }) {
    const pointer = useRef({ x: 0, y: 0 });

    useEffect(() => {
        const onMove = (event) => {
            pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1;
            pointer.current.y = (event.clientY / window.innerHeight) * 2 - 1;
        };
        window.addEventListener('pointermove', onMove, { passive: true });
        return () => window.removeEventListener('pointermove', onMove);
    }, []);

    return (
        <>
            <Starfield animate={animate} pointer={pointer} />
            <Sigil animate={animate} pointer={pointer} />
        </>
    );
}

export default function Scene3D() {
    const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    return (
        <div className="scene3d" aria-hidden="true">
            <Canvas
                dpr={[1, 1.5]}
                frameloop={animate ? 'always' : 'demand'}
                camera={{ position: [0, 0, 6], fov: 45 }}
                gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
            >
                <Scene animate={animate} />
            </Canvas>
        </div>
    );
}
