import type { Metadata } from 'next';
import { Frame } from '../ui';
import { JudgeDemo } from './judge-demo';

export const metadata: Metadata = { title: 'Judge demo | The Event Folks' };

export default function DemoPage() {
  return <Frame demo>
    <JudgeDemo />
  </Frame>;
}
