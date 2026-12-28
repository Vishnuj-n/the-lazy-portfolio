import { createRouter, createWebHistory } from 'vue-router';
import HomeView from '../views/HomeView.vue';
import ProjectDetail from '../views/ProjectDetail.vue';
import projectsData from '../data/projects.json';

function findLiveRedirect(slug) {
  if (typeof slug !== 'string') return null;
  const normalized = slug.trim().toLowerCase();
  const match = (projectsData || []).find(
    (project) => (project.repoName || '').toLowerCase() === normalized,
  );
  const rawUrl = match?.liveUrl || match?.links?.live;
  if (typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

const routes = [
  { path: '/', name: 'Home', component: HomeView },
  { path: '/project/:id', name: 'ProjectDetail', component: ProjectDetail },
  {
    path: '/:slug',
    name: 'ProjectRedirect',
    component: HomeView,
    beforeEnter(to) {
      const target = findLiveRedirect(to.params.slug);
      if (target) {
        window.location.replace(target);
        return false;
      }
      return { name: 'Home' };
    },
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 };
  },
});

export default router;
