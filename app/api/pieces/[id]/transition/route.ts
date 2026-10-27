import { NextRequest, NextResponse } from 'next/server';
import { PieceStatus } from '@prisma/client';
import { transitionPiece, workflowErrorResponse } from '../../../../../lib/piece-workflow';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { status } = await request.json();
    return NextResponse.json(await transitionPiece(params.id, status as PieceStatus, 'human'));
  } catch (error) {
    const result = workflowErrorResponse(error);
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
}
