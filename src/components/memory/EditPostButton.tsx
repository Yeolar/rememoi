import { Trans } from '@/components/i18n/Trans'
import { PencilLineMark } from '@/components/icons/PencilLineMark'
import { PencilMark } from '@/components/icons/PencilMark'
import { Button } from '@/components/ui/Button'

export function EditPostButton({ postId }: { postId: string }) {
  return (
    <Button href={`/admin/posts/${postId}`} className='gap-x-1.5'>
      <span className='relative inline-flex size-4 items-center justify-center'>
        <PencilMark className='size-4 transition-opacity group-hover:opacity-0' />
        <PencilLineMark className='absolute inset-0 size-4 text-primary opacity-0 transition-opacity group-hover:opacity-100' />
      </span>
      <Trans en='Edit' zh='编辑' />
    </Button>
  )
}
