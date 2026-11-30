import { AnimatePresence, motion, type Variants } from 'framer-motion';
import type { Scene, Settings, TransitionStyle } from '@/types';
import { themeFor } from './theme';
import type { SceneCtx } from './Frame';
import { FaceCameraScene, MediaScene, SplitScene, TextScene } from './layouts/basic';
import { BigNumberScene, ClaimScene, ComparisonScene, GraphScene, ListScene, MapScene, TimelineScene, VerdictScene } from './layouts/data';
import { FinancialScene } from './layouts/finance';
import { BeforeAfterScene, HeadlineScene, ProsConsScene, QuoteScene, RatingScene } from './layouts/statement';
import { DecisionTreeScene, FlywheelScene, FunnelScene, ProcessFlowScene } from './layouts/flow';
import { CostStackScene, MatrixScene, RiskMatrixScene } from './layouts/numbers';
import { EvidenceBoardScene, ProductBreakdownScene } from './layouts/proof';
import type { SeriesId } from '@/types';

export function SceneView({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  switch (scene.visual) {
    case 'face_camera':
      return <FaceCameraScene scene={scene} ctx={ctx} overlay={false} />;
    case 'face_camera_overlay':
      return <FaceCameraScene scene={scene} ctx={ctx} overlay />;
    case 'animated_text':
      return <TextScene scene={scene} ctx={ctx} />;
    case 'product_image':
      return <MediaScene scene={scene} ctx={ctx} variant="product" />;
    case 'screenshot':
      return <MediaScene scene={scene} ctx={ctx} variant="screenshot" />;
    case 'full_video':
      return <MediaScene scene={scene} ctx={ctx} variant="video" />;
    case 'split_screen':
      return <SplitScene scene={scene} ctx={ctx} />;
    case 'big_number':
      return <BigNumberScene scene={scene} ctx={ctx} />;
    case 'claim':
      return <ClaimScene scene={scene} ctx={ctx} />;
    case 'comparison':
      return <ComparisonScene scene={scene} ctx={ctx} />;
    case 'graph':
      return <GraphScene scene={scene} ctx={ctx} />;
    case 'financial':
      return <FinancialScene scene={scene} ctx={ctx} />;
    case 'timeline':
      return <TimelineScene scene={scene} ctx={ctx} />;
    case 'list':
      return <ListScene scene={scene} ctx={ctx} />;
    case 'verdict':
      return <VerdictScene scene={scene} ctx={ctx} />;
    case 'map':
      return <MapScene scene={scene} ctx={ctx} />;
    case 'headline':
      return <HeadlineScene scene={scene} ctx={ctx} />;
    case 'quote':
      return <QuoteScene scene={scene} ctx={ctx} />;
    case 'process_flow':
      return <ProcessFlowScene scene={scene} ctx={ctx} />;
    case 'funnel':
      return <FunnelScene scene={scene} ctx={ctx} />;
    case 'flywheel':
      return <FlywheelScene scene={scene} ctx={ctx} />;
    case 'pros_cons':
      return <ProsConsScene scene={scene} ctx={ctx} />;
    case 'matrix':
      return <MatrixScene scene={scene} ctx={ctx} />;
    case 'cost_stack':
      return <CostStackScene scene={scene} ctx={ctx} />;
    case 'decision_tree':
      return <DecisionTreeScene scene={scene} ctx={ctx} />;
    case 'risk_matrix':
      return <RiskMatrixScene scene={scene} ctx={ctx} />;
    case 'product_breakdown':
      return <ProductBreakdownScene scene={scene} ctx={ctx} />;
    case 'evidence_board':
      return <EvidenceBoardScene scene={scene} ctx={ctx} />;
    case 'rating':
      return <RatingScene scene={scene} ctx={ctx} />;
    case 'before_after':
      return <BeforeAfterScene scene={scene} ctx={ctx} />;
    default:
      return <TextScene scene={scene} ctx={ctx} />;
  }
}

const T = 0.45;
const VARIANTS: Record<TransitionStyle, Variants> = {
  fade: { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } },
  slide: { initial: { opacity: 0, x: 140 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -140 } },
  zoom: { initial: { opacity: 0, scale: 1.12 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.94 } },
  wipe: { initial: { clipPath: 'inset(0 100% 0 0)' }, animate: { clipPath: 'inset(0 0% 0 0)' }, exit: { opacity: 0 } },
  cut: { initial: { opacity: 1 }, animate: { opacity: 1 }, exit: { opacity: 1 } },
};

export interface StageProps {
  scene: Scene | undefined;
  /** change this to replay the current scene */
  playKey: string | number;
  series: SeriesId;
  seconds?: number;
  partLabel: string;
  projectTitle: string;
  index: number;
  total: number;
  settings: Settings;
  /** manual reveal: how many items are currently shown (undefined = automatic timing) */
  step?: number;
}

/** Renders one scene with enter/exit transitions. */
export function Stage({ scene, playKey, series, partLabel, projectTitle, index, total, settings, step }: StageProps) {
  if (!scene) {
    return (
      <div className="reel-font" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#A3A5AD', fontSize: 48 }}>
        No scenes yet
      </div>
    );
  }
  const ctx: SceneCtx = { theme: themeFor(series), seconds: scene.duration, step, partLabel, projectTitle, index, total, settings };
  const tr = scene.transition ?? 'fade';
  const dur = tr === 'cut' ? 0 : T;
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.div
        key={`${scene.id}:${playKey}`}
        variants={VARIANTS[tr]}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={{ duration: dur, ease: [0.2, 0.8, 0.2, 1] }}
        style={{ position: 'absolute', inset: 0 }}
      >
        <SceneView scene={scene} ctx={ctx} />
      </motion.div>
    </AnimatePresence>
  );
}
