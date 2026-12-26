import React from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import RepoReviewFlow from './repoFlow/RepoReviewFlow';
import { DemoChrome } from './repoFlow/DemoChrome';
import '../src/index.css';

createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user">
    <DemoChrome>
      <RepoReviewFlow apiBase="https://kp-live-demo.live-demo-service.workers.dev" />
    </DemoChrome>
  </MotionConfig>,
);
