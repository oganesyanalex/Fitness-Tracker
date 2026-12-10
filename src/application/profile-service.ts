import type { Questionnaire } from '../domain/profile'
import type { ProfileRepository } from './repositories'

export class ProfileService {
  constructor(private readonly profiles: ProfileRepository) {}

  read() { return this.profiles.read() }

  updateIdentity(name: string, avatar?: Blob | null) {
    return this.profiles.update((profile) => profile.updateIdentity(name, avatar))
  }

  saveQuestionnaire(answers: Questionnaire) {
    return this.profiles.update((profile) => profile.completeQuestionnaire(answers))
  }

  resetQuestionnaire() {
    return this.profiles.update((profile) => profile.resetQuestionnaire())
  }

  skipQuestionnaire() {
    return this.profiles.update((profile) => profile.skipQuestionnaire())
  }
}
