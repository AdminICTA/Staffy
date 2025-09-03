'use server';
/**
 * @fileOverview A user avatar generation AI agent.
 *
 * - generateUserAvatar - A function that handles the avatar generation process.
 * - GenerateUserAvatarInput - The input type for the generateUserAvatar function.
 * - GenerateUserAvatarOutput - The return type for the generateUserAvatar function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { googleAI } from '@genkit-ai/googleai';
import * as dotenv from 'dotenv';

dotenv.config();

const GenerateUserAvatarInputSchema = z.object({
  prompt: z.string().describe('A prompt to generate a user avatar.'),
});
export type GenerateUserAvatarInput = z.infer<typeof GenerateUserAvatarInputSchema>;

const GenerateUserAvatarOutputSchema = z.object({
  dataUri: z.string().describe('The generated image as a data URI.'),
});
export type GenerateUserAvatarOutput = z.infer<typeof GenerateUserAvatarOutputSchema>;

export async function generateUserAvatar(input: GenerateUserAvatarInput): Promise<GenerateUserAvatarOutput> {
  return generateUserAvatarFlow(input);
}

const generateUserAvatarFlow = ai.defineFlow(
  {
    name: 'generateUserAvatarFlow',
    inputSchema: GenerateUserAvatarInputSchema,
    outputSchema: GenerateUserAvatarOutputSchema,
  },
  async (input) => {
    const { media } = await ai.generate({
        model: googleAI.model('imagen-4.0-fast-generate-001'),
        prompt: `Generate a photorealistic, professional headshot for a corporate staff profile. The person should appear friendly and competent. ${input.prompt}`,
        config: {
            aspectRatio: "1:1"
        }
    });
    
    if (!media.url) {
        throw new Error('Image generation failed to return a data URI.');
    }

    return { dataUri: media.url };
  }
);
