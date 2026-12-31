import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { animateToasts } from '@org/shell';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: ` <router-outlet></router-outlet> `,
})
export class AppComponent {
  constructor() {
    animateToasts();
  }
}
