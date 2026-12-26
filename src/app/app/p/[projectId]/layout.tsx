'use client';

import type { ReactNode } from 'react';
import { useParams } from 'next/navigation';
import { LeaveProjectProvider } from './LeaveProject';

export default function ProjectLayout({ children }: { children: ReactNode }) {
  const projectId = decodeURIComponent(
    useParams<{ projectId: string }>().projectId
  );
  return (
    <LeaveProjectProvider key={projectId} projectId={projectId}>
      {children}
    </LeaveProjectProvider>
  );
}
