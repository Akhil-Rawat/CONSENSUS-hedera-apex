// ============================================================================
// CONSENSUS — Topic Manager
// Manages HCS topic lifecycle: creation, mapping, and metadata.
// ============================================================================

import { HCSClient } from "./HCSClient";

export interface TopicMapping {
  topicId: string;
  institutionId: string;
  institutionName: string;
  createdAt: number;
  messageCount: number;
}

export class TopicManager {
  private hcsClient: HCSClient;
  private topics: Map<string, TopicMapping> = new Map();
  private institutionTopics: Map<string, string> = new Map(); // institutionId -> topicId

  constructor(hcsClient: HCSClient) {
    this.hcsClient = hcsClient;
  }

  // ---------------------------------------------------------------------------
  // Create and register a topic for an institution
  // ---------------------------------------------------------------------------
  async createAndRegisterTopic(
    institutionId: string,
    institutionName: string,
  ): Promise<string> {
    const topicId =
      await this.hcsClient.createInstitutionTopic(institutionName);

    const mapping: TopicMapping = {
      topicId,
      institutionId,
      institutionName,
      createdAt: Date.now(),
      messageCount: 0,
    };

    this.topics.set(topicId, mapping);
    this.institutionTopics.set(institutionId, topicId);

    return topicId;
  }

  // ---------------------------------------------------------------------------
  // Get topic ID for an institution
  // ---------------------------------------------------------------------------
  getTopicForInstitution(institutionId: string): string | undefined {
    return this.institutionTopics.get(institutionId);
  }

  // ---------------------------------------------------------------------------
  // Register an existing topic
  // ---------------------------------------------------------------------------
  registerTopic(
    topicId: string,
    institutionId: string,
    institutionName: string,
  ): void {
    this.topics.set(topicId, {
      topicId,
      institutionId,
      institutionName,
      createdAt: Date.now(),
      messageCount: 0,
    });
    this.institutionTopics.set(institutionId, topicId);
  }

  // ---------------------------------------------------------------------------
  // Increment message count for a topic
  // ---------------------------------------------------------------------------
  incrementMessageCount(topicId: string): void {
    const mapping = this.topics.get(topicId);
    if (mapping) {
      mapping.messageCount++;
    }
  }

  // ---------------------------------------------------------------------------
  // Get all registered topics
  // ---------------------------------------------------------------------------
  getAllTopics(): TopicMapping[] {
    return Array.from(this.topics.values());
  }

  // ---------------------------------------------------------------------------
  // Get topic mapping by topic ID
  // ---------------------------------------------------------------------------
  getTopic(topicId: string): TopicMapping | undefined {
    return this.topics.get(topicId);
  }
}
