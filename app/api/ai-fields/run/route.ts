import { NextRequest, NextResponse } from 'next/server';
import { runAiField } from '../../../../lib/ai-fields';
export async function POST(request: NextRequest) { try { const { fieldId, entityIds } = await request.json(); if (!fieldId || !Array.isArray(entityIds) || !entityIds.length) return NextResponse.json({ error: 'fieldId and entityIds are required' }, { status: 400 }); return NextResponse.json({ values: await runAiField(fieldId, entityIds) }); } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); } }
