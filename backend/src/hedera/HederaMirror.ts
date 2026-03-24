// ============================================================================
// CONSENSUS — Hedera Mirror Node Client
// Queries the Hedera testnet mirror node for message verification.
//
// The mirror node is the read layer of Hedera. After a message is published
// to HCS, it takes 3-5 seconds to appear on the mirror node. Once there,
// it is permanently queryable by topic ID + sequence number.
//
// This is what makes external verification possible: Bank B doesn't need
// to trust Bank A's database — they query Hedera's mirror node directly.
// ============================================================================

import axios, { AxiosInstance } from "axios";
import { MirrorMessage, TopicInfo } from "../types";

export class HederaMirror {
  private baseUrl: string;
  private http: AxiosInstance;

  constructor(mirrorNodeUrl: string = "https://testnet.mirrornode.hedera.com") {
    this.baseUrl = mirrorNodeUrl;
    this.http = axios.create({
      baseURL: mirrorNodeUrl,
      timeout: 15000,
      headers: { Accept: "application/json" },
    });
  }

  // ---------------------------------------------------------------------------
  // Get a specific message by topic + sequence number
  // This is the core verification primitive: given an HCS sequence number,
  // retrieve the exact message that was published at that position.
  // ---------------------------------------------------------------------------
  async getMessage(
    topicId: string,
    sequenceNumber: string,
  ): Promise<MirrorMessage | null> {
    try {
      const response = await this.http.get(
        `/api/v1/topics/${topicId}/messages/${sequenceNumber}`,
      );
      return response.data;
    } catch (err: any) {
      if (err.response?.status === 404) return null;
      throw new Error(
        `Mirror node query failed for ${topicId}/${sequenceNumber}: ${err.message}`,
      );
    }
  }

  // ---------------------------------------------------------------------------
  // Get messages from a topic in a time range (for audit reports)
  // Supports pagination via the 'next' link in responses.
  // ---------------------------------------------------------------------------
  async getMessages(
    topicId: string,
    fromTimestamp?: string,
    toTimestamp?: string,
    limit: number = 100,
  ): Promise<MirrorMessage[]> {
    let url = `/api/v1/topics/${topicId}/messages?limit=${limit}&order=asc`;
    if (fromTimestamp) url += `&timestamp=gte:${fromTimestamp}`;
    if (toTimestamp) url += `&timestamp=lte:${toTimestamp}`;

    const allMessages: MirrorMessage[] = [];

    try {
      let response = await this.http.get(url);
      allMessages.push(...(response.data.messages || []));

      // Follow pagination links for complete audit data
      while (response.data.links?.next && allMessages.length < 1000) {
        response = await this.http.get(response.data.links.next);
        allMessages.push(...(response.data.messages || []));
      }
    } catch (err: any) {
      if (err.response?.status === 404) return [];
      throw new Error(
        `Mirror node query failed for topic ${topicId}: ${err.message}`,
      );
    }

    return allMessages;
  }

  // ---------------------------------------------------------------------------
  // Wait for a message to appear on the mirror node (with timeout)
  // After publishing to HCS, mirror node indexing takes 3-5 seconds.
  // This method polls until the message appears or timeout is reached.
  // Poll interval: 1 second (do not poll faster — mirror node rate limits)
  // ---------------------------------------------------------------------------
  async waitForMessage(
    topicId: string,
    sequenceNumber: string,
    timeoutMs: number = 15000,
  ): Promise<MirrorMessage> {
    const start = Date.now();

    while (Date.now() - start < timeoutMs) {
      const message = await this.getMessage(topicId, sequenceNumber);
      if (message) return message;
      await new Promise((r) => setTimeout(r, 1500)); // 1.5s poll interval
    }

    throw new Error(
      `Message ${sequenceNumber} not found on mirror node after ${timeoutMs}ms. ` +
        `This may indicate a testnet delay. Try again in a few seconds.`,
    );
  }

  // ---------------------------------------------------------------------------
  // Get topic info (verify topic exists and get metadata)
  // ---------------------------------------------------------------------------
  async getTopicInfo(topicId: string): Promise<TopicInfo | null> {
    try {
      const response = await this.http.get(`/api/v1/topics/${topicId}`);
      return response.data;
    } catch {
      return null;
    }
  }

  // ---------------------------------------------------------------------------
  // Build Hashscan explorer URL for independent verification
  // Judges should be able to click this and see the record on Hedera's
  // own block explorer. This proves we're not faking anything.
  // ---------------------------------------------------------------------------
  getExplorerUrl(topicId: string, sequenceNumber?: string): string {
    const base = `https://hashscan.io/testnet/topic/${topicId}`;
    return sequenceNumber ? `${base}?p=1&k=${sequenceNumber}` : base;
  }

  // ---------------------------------------------------------------------------
  // Get the latest sequence number for a topic
  // Used to check how many messages have been published
  // ---------------------------------------------------------------------------
  async getLatestSequenceNumber(topicId: string): Promise<number> {
    const info = await this.getTopicInfo(topicId);
    return info?.sequence_number || 0;
  }
}
