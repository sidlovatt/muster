import { render } from 'preact';
import '../styles.css';
import { PlayApp } from './PlayApp';
import { registerSW } from '../sw-register';

render(<PlayApp />, document.getElementById('app')!);
registerSW();
