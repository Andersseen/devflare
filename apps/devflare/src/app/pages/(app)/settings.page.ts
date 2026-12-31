import type { RouteMeta } from '@analogjs/router';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import {
  VoltCard,
  VoltCardHeader,
  VoltCardTitle,
  VoltCardContent,
  VoltFormField,
  VoltInput,
  VoltLabel,
  VoltButton,
  VoltAvatar,
  VoltAvatarFallback,
  VoltTabs,
  VoltTabsList,
  VoltTabsTrigger,
  VoltTabsContent,
  VoltError,
} from '@voltui/components/quartz';
import { DevAuth } from '@dev-auth/angular';
import { DevAuthAdminService } from '@org/core';
import { CloudflareSection } from '../settings/cloudflare-section';
import { IdentitySection } from '../settings/identity/identity-section';

export const routeMeta: RouteMeta = {
  title: 'Settings · DevFlare',
};

@Component({
  selector: 'app-settings-page',
  imports: [
    FormsModule,
    LucideAngularModule,
    VoltCard,
    VoltCardHeader,
    VoltCardTitle,
    VoltCardContent,
    VoltFormField,
    VoltInput,
    VoltLabel,
    VoltButton,
    VoltAvatar,
    VoltAvatarFallback,
    VoltTabs,
    VoltTabsList,
    VoltTabsTrigger,
    VoltTabsContent,
    VoltError,
    CloudflareSection,
    IdentitySection,
  ],
  template: `
    <div class="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 class="text-3xl font-bold tracking-tight">Settings</h1>
        <p class="text-muted-foreground mt-1">
          Manage your profile and preferences
        </p>
      </div>

      <volt-tabs [(value)]="activeTab">
        <volt-tabs-list>
          <volt-tabs-trigger value="profile">Profile</volt-tabs-trigger>
          <volt-tabs-trigger value="integrations"
            >Integrations</volt-tabs-trigger
          >
          <!-- Only for administrators of dev-auth, which the provider decides;
               see /api/admin/whoami. Most users never see this tab. -->
          @if (isIdentityAdmin()) {
            <volt-tabs-trigger value="identity">Identity</volt-tabs-trigger>
          }
        </volt-tabs-list>

        <volt-tabs-content value="profile">
          <volt-card>
            <volt-card-header>
              <volt-card-title>Profile</volt-card-title>
            </volt-card-header>
            <volt-card-content class="space-y-6">
              <div class="flex items-center gap-6">
                <volt-avatar class="w-16 h-16 text-2xl">
                  @if (auth.user()?.image) {
                    <img
                      [src]="auth.user()?.image"
                      class="w-full h-full object-cover"
                      alt=""
                    />
                  } @else {
                    <volt-avatar-fallback>{{
                      (auth.user()?.name || auth.user()?.email || '?').charAt(0)
                    }}</volt-avatar-fallback>
                  }
                </volt-avatar>
                <p class="text-sm text-muted-foreground">
                  Your picture and email come from the account you sign in with.
                </p>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <volt-form-field>
                  <volt-label>Full name</volt-label>
                  <volt-input
                    [(value)]="userName"
                    autocomplete="name"
                    ariaLabel="Full name"
                  />
                </volt-form-field>
                <volt-form-field>
                  <volt-label>Email address</volt-label>
                  <volt-input
                    type="email"
                    [(value)]="userEmail"
                    [disabled]="true"
                    ariaLabel="Email address"
                  />
                </volt-form-field>
              </div>

              @if (saveError()) {
                <volt-error>{{ saveError() }}</volt-error>
              }

              <div class="flex justify-end">
                <volt-button
                  variant="solid"
                  (click)="saveProfile()"
                  [disabled]="isSaving()"
                >
                  @if (isSaving()) {
                    <lucide-icon
                      name="loader"
                      class="animate-spin w-4 h-4 mr-1"
                    />
                    Saving...
                  } @else if (saved()) {
                    <lucide-icon name="check" class="w-4 h-4 mr-1" />
                    Saved!
                  } @else {
                    Save Changes
                  }
                </volt-button>
              </div>
            </volt-card-content>
          </volt-card>
        </volt-tabs-content>

        <volt-tabs-content value="integrations">
          <div class="space-y-4">
            <!-- Its content is for administrators, which the server decides. -->
            <app-cloudflare-section />
          </div>
        </volt-tabs-content>

        @if (isIdentityAdmin()) {
          <volt-tabs-content value="identity">
            <app-identity-section />
          </volt-tabs-content>
        }
      </volt-tabs>
    </div>
  `,
})
export default class SettingsPage {
  auth = inject(DevAuth);
  private readonly devAuthAdmin = inject(DevAuthAdminService);

  /**
   * Whether to offer the Identity tab. dev-auth is the authority on who may
   * administer it, so this is asked rather than derived from anything local —
   * a second list here would drift out of step with `ADMIN_EMAILS` and offer
   * controls the API then refuses.
   */
  readonly isIdentityAdmin = signal(false);

  activeTab = signal('profile');
  saved = signal(false);
  isSaving = signal(false);
  saveError = signal('');

  userName = signal('');
  userEmail = signal('');

  constructor() {
    const u = this.auth.user();
    if (u) {
      this.userName.set(u.name || '');
      this.userEmail.set(u.email || '');
    }

    if (typeof window !== 'undefined') {
      // Not awaited: the rest of the page must not wait on the provider, and a
      // failure here simply means the tab stays hidden.
      void this.devAuthAdmin
        .loadWhoami()
        .then((admin) => this.isIdentityAdmin.set(admin))
        .catch(() => this.isIdentityAdmin.set(false));
    }
  }

  async saveProfile() {
    this.isSaving.set(true);
    this.saveError.set('');
    this.saved.set(false);

    try {
      if (this.userName()) {
        await this.auth.updateName(this.userName());
      }

      this.saved.set(true);
      setTimeout(() => this.saved.set(false), 2000);
    } catch (err: unknown) {
      this.saveError.set(
        err instanceof Error ? err.message : 'Failed to save profile',
      );
    } finally {
      this.isSaving.set(false);
    }
  }
}
