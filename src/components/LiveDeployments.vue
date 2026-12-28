<script setup>
import { RouterLink } from 'vue-router';

defineProps({
  projects: {
    type: Array,
    default: () => [],
  },
});

function liveUrlFor(project) {
  return project.liveUrl || project.links?.live || '';
}

function slugFor(project) {
  return (project.repoName || project.title || '').toLowerCase();
}
</script>

<template>
  <section
    v-if="projects.length"
    id="live-deployments"
    class="px-6 md:px-8 pb-16 md:pb-20 max-w-5xl mx-auto"
    aria-labelledby="live-deployments-title"
  >
    <div class="flex items-center gap-3 mb-5">
      <span
        style="display: inline-block; width: 6px; height: 6px; border-radius: 999px; background: var(--primary); box-shadow: 0 0 8px var(--primary);"
        aria-hidden="true"
      />
      <div style="width: 24px; height: 1px; background: var(--muted-foreground); opacity: 0.4;" />
      <span style="font-family: var(--font-mono); font-size: 11px; color: var(--muted-foreground); letter-spacing: 0.12em; text-transform: uppercase;">
        Live Deployments
      </span>
    </div>

    <div class="flex flex-col md:flex-row md:items-end justify-between gap-2 mb-6">
      <div>
        <h3
          id="live-deployments-title"
          style="font-family: var(--font-display); font-size: clamp(22px, 3vw, 30px); font-weight: 600; letter-spacing: -0.02em; color: var(--foreground);"
        >
          Deployed & reachable now
        </h3>
        <p style="font-family: var(--font-sans); font-size: 13.5px; color: var(--muted-foreground); margin-top: 4px; max-width: 540px;">
          Auto-detected from repository homepages and project manifests, with clean short paths for direct launch.
        </p>
      </div>
    </div>

    <div class="flex flex-wrap gap-4">
      <div
        v-for="(p, i) in projects"
        :key="p.repoName || p.title || i"
        data-testid="live-deployment-card"
        style="background: var(--card); border: 1px solid var(--border); border-radius: var(--radius); padding: 20px 22px; transition: border-color 0.15s;"
        class="hover:border-[rgba(200,245,66,0.28)] w-full md:w-auto md:flex-[1_1_calc(50%-0.5rem)]"
      >
        <div class="flex items-start justify-between gap-4 mb-2.5">
          <div class="min-w-0">
            <div class="flex items-center gap-2 mb-1.5 flex-wrap">
              <span
                class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm border"
                style="font-family: var(--font-mono); font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; background: rgba(200,245,66,0.08); border-color: rgba(200,245,66,0.25); color: var(--primary);"
              >
                <span style="width: 5px; height: 5px; border-radius: 999px; background: var(--primary); display: inline-block;" />
                Live
              </span>
              <span style="font-family: var(--font-mono); font-size: 10px; letter-spacing: 0.1em; color: var(--muted-foreground); text-transform: uppercase;">
                {{ p.category || 'DEPLOYMENT' }}
              </span>
            </div>
            <h4 style="font-family: var(--font-display); font-size: 18px; font-weight: 600; letter-spacing: -0.02em; color: var(--foreground);">
              {{ p.title }}
            </h4>
          </div>

          <a
            :href="liveUrlFor(p)"
            target="_blank"
            rel="noreferrer"
            style="font-family: var(--font-mono); font-size: 11px; color: var(--primary-foreground); background: var(--primary); text-decoration: none; white-space: nowrap; padding: 5px 11px; border-radius: var(--radius); flex-shrink: 0; font-weight: 500;"
            class="hover:opacity-90"
          >
            Launch ↗
          </a>
        </div>

        <p style="font-family: var(--font-sans); font-size: 13px; line-height: 1.55; color: var(--secondary-foreground); margin-bottom: 14px;">
          {{ p.summary }}
        </p>

        <div class="flex items-center justify-between gap-3 flex-wrap">
          <a
            :href="'/' + slugFor(p)"
            style="font-family: var(--font-mono); font-size: 11px; color: var(--muted-foreground); border: 1px solid var(--border); padding: 2px 8px; border-radius: var(--radius); transition: color 0.15s, border-color 0.15s;"
            class="hover:text-[var(--foreground)] hover:border-[rgba(240,237,232,0.25)]"
          >
            /{{ slugFor(p) }}
          </a>
          <RouterLink
            :to="'/project/' + slugFor(p)"
            style="font-family: var(--font-mono); font-size: 11px; color: var(--muted-foreground); transition: color 0.15s;"
            class="hover:text-[var(--foreground)]"
          >
            Details →
          </RouterLink>
        </div>
      </div>
    </div>
  </section>
</template>
