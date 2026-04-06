import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: '/workbench', pathMatch: 'full' },
  { path: 'workbench', loadComponent: () => import('./components/workbench/workbench.component').then(m => m.WorkbenchComponent) }
];
