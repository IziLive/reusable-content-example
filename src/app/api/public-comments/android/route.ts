import { NextRequest } from 'next/server'
import { handlePublicCommentPost } from '@/utilities/handlePublicCommentPost'

export async function POST(request: NextRequest) {
  return handlePublicCommentPost(request, 'android')
}