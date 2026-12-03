import { docsLoader } from '@astrojs/starlight/loaders'
import { docsSchema } from '@astrojs/starlight/schema'
import { defineCollection } from 'astro:content'
import { z } from 'astro/zod'
import { ExtendDocsSchema } from 'starlight-theme-black/schema'

export const collections = {
  docs: defineCollection({
    loader: docsLoader(),
    schema: docsSchema({
      extend: ExtendDocsSchema.extend({
        schema: z.record(z.string(), z.any()).optional(),
      }),
    }),
  }),
}

