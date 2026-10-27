'use client';

import { Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

export default function IdeaDetailActions({ id }: { id: string }) {
  const router = useRouter();
  async function score() {
    const response = await fetch('/api/agents/score-idea', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ideaId: id }) });
    if (response.ok) { toast.success('AI analysis complete'); router.refresh(); }
    else toast.error('AI analysis failed');
  }
  return <div className="top-actions"><button className="button primary" onClick={score}><Sparkles size={15} /> Score with AI</button></div>;
}
