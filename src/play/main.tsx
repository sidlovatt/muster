import { render } from 'preact';
import '../styles.css';
import { PlayApp, PhonePreview } from './PlayApp';
import { registerSW } from '../sw-register';

// ?preview shows one step's phone view for the builder.
const preview = new URLSearchParams(location.search).has('preview');
render(preview ? <PhonePreview /> : <PlayApp />, document.getElementById('app')!);
if (!preview) registerSW();
