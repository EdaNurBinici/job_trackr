import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { lookup } from 'mime-types';
import { writeFile, unlink, readdir, readFile } from 'fs/promises';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { pool } from '../config/database';
const isS3Configured = !!(
  process.env.AWS_ACCESS_KEY_ID &&
  process.env.AWS_SECRET_ACCESS_KEY &&
  process.env.AWS_S3_BUCKET
);
const s3Client = isS3Configured ? new S3Client({
  region: process.env.AWS_REGION || 'auto',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
  ...(process.env.AWS_ENDPOINT_URL ? {
    endpoint: process.env.AWS_ENDPOINT_URL,
    forcePathStyle: true,
  } : {}),
}) : null;
const BUCKET_NAME = process.env.AWS_S3_BUCKET || 'jobtrackr-files';
const LOCAL_STORAGE_PATH = './uploads/cvs';
if (!isS3Configured && !existsSync(LOCAL_STORAGE_PATH)) {
  mkdirSync(LOCAL_STORAGE_PATH, { recursive: true });
}
export interface UploadResult {
  key: string;
  bucket: string;
  url: string;
}
export class S3Service {
  static async uploadFile(
    buffer: Buffer,
    fileName: string,
    userId: string,
    folder: string = 'files'
  ): Promise<UploadResult> {
    try {
      const timestamp = Date.now();
      const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
      const key = `${folder}/${userId}/${timestamp}-${sanitizedFileName}`;
      const contentType = lookup(fileName) || 'application/octet-stream';
      if (isS3Configured && s3Client) {
        const command = new PutObjectCommand({
          Bucket: BUCKET_NAME,
          Key: key,
          Body: buffer,
          ContentType: contentType,
        });
        await s3Client.send(command);
        const url = `https://${BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
        return {
          key,
          bucket: BUCKET_NAME,
          url,
        };
      } else {
        const userFolder = join(LOCAL_STORAGE_PATH, userId);
        if (!existsSync(userFolder)) {
          mkdirSync(userFolder, { recursive: true });
        }
        const localFileName = `${timestamp}-${sanitizedFileName}`;
        const localPath = join(userFolder, localFileName);
        await writeFile(localPath, buffer);
        // The disk is wiped on every restart, so keep a copy in the database too
        try {
          await pool.query('INSERT INTO file_blobs (storage_key, data) VALUES ($1, $2)', [localPath, buffer]);
        } catch (error) {
          console.error('Could not keep a database copy of the file:', error);
        }
        const baseUrl = process.env.NODE_ENV === 'production' 
          ? (process.env.BACKEND_URL || 'http://localhost:8080')
          : `http://localhost:${process.env.PORT || 8080}`;
        return {
          key: localPath,
          bucket: 'local',
          url: `${baseUrl}/uploads/cvs/${userId}/${localFileName}`,
        };
      }
    } catch (error) {
      console.error('File upload error:', error);
      throw new Error('Failed to upload file');
    }
  }
  static async getSignedUrl(key: string, expiresIn: number = 3600): Promise<string> {
    try {
      if (isS3Configured && s3Client) {
        const command = new PutObjectCommand({
          Bucket: BUCKET_NAME,
          Key: key,
        });
        const signedUrl = await getSignedUrl(s3Client, command as any, { expiresIn });
        return signedUrl;
      } else {
        const pathParts = key.split(/[/\\]/);
        const userId = pathParts[pathParts.length - 2];
        const fileName = pathParts[pathParts.length - 1];
        const baseUrl = process.env.NODE_ENV === 'production' 
          ? (process.env.BACKEND_URL || 'http://localhost:8080')
          : `http://localhost:${process.env.PORT || 8080}`;
        return `${baseUrl}/uploads/cvs/${userId}/${fileName}`;
      }
    } catch (error) {
      console.error('Signed URL error:', error);
      throw new Error('Failed to generate signed URL');
    }
  }
  static async deleteFile(key: string): Promise<void> {
    try {
      if (isS3Configured && s3Client) {
        const command = new DeleteObjectCommand({
          Bucket: BUCKET_NAME,
          Key: key,
        });
        await s3Client.send(command);
      } else {
        if (existsSync(key)) {
          await unlink(key);
        }
        try {
          await pool.query('DELETE FROM file_blobs WHERE storage_key = $1', [key]);
        } catch (error) {
          console.error('Could not delete the database copy of the file:', error);
        }
      }
    } catch (error) {
      console.error('File delete error:', error);
      throw new Error('Failed to delete file');
    }
  }
  static async listUserFiles(userId: string, folder: string = 'files'): Promise<string[]> {
    try {
      if (isS3Configured && s3Client) {
        const command = new ListObjectsV2Command({
          Bucket: BUCKET_NAME,
          Prefix: `${folder}/${userId}/`,
        });
        const response = await s3Client.send(command);
        return response.Contents?.map(item => item.Key!) || [];
      } else {
        const userFolder = join(LOCAL_STORAGE_PATH, userId);
        if (!existsSync(userFolder)) {
          return [];
        }
        const files = await readdir(userFolder);
        return files.map(f => join(userFolder, f));
      }
    } catch (error) {
      console.error('File list error:', error);
      throw new Error('Failed to list files');
    }
  }
  static async getFileBuffer(key: string): Promise<Buffer> {
    try {
      if (isS3Configured && s3Client) {
        const command = new GetObjectCommand({
          Bucket: BUCKET_NAME,
          Key: key,
        });
        const response = await s3Client.send(command);
        const stream = response.Body;
        if (!stream) throw new Error('Empty S3 response');
        const chunks: Uint8Array[] = [];
        for await (const chunk of stream as AsyncIterable<Uint8Array>) {
          chunks.push(chunk);
        }
        return Buffer.concat(chunks);
      } else {
        const path = await import('path');
        const normalizedKey = key.replace(/\\/g, '/');
        const filePath = path.isAbsolute(normalizedKey) ? normalizedKey : path.join(process.cwd(), normalizedKey);
        return await readFile(filePath);
      }
    } catch (error: any) {
      if (error?.code === 'ENOENT' && process.env.NODE_ENV === 'production') {
        console.error('File not found (Railway/ephemeral filesystem?). Configure AWS S3 or use Railway Volumes for uploads.');
      }
      if (error?.code === 'ENOENT') {
        const copy = await this.getStoredCopy(key);
        if (copy) return copy;
        throw new Error('CV file not found on the server. Please upload the CV again.');
      }
      throw error;
    }
  }
  static async getStoredCopy(key: string): Promise<Buffer | null> {
    try {
      const result = await pool.query('SELECT data FROM file_blobs WHERE storage_key = $1', [key]);
      return result.rows[0]?.data ?? null;
    } catch (error) {
      console.error('Could not read the database copy of the file:', error);
      return null;
    }
  }
  static isConfigured(): boolean {
    return isS3Configured;
  }
}
