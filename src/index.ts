import * as xb from 'xrblocks';
import {DrivingSimApp} from './DrivingSimApp';
import {OpeningSplash} from './ui/OpeningSplash';
import {detectSoftwareWebGL} from './world/materials';

document.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);
  const skipSplash =
    params.get('autostart') === '1' || params.get('skipSplash') === '1';
  const openingSplash = new OpeningSplash(document.body, {
    skipImmediately: skipSplash,
  });
  openingSplash.setProgress(0.24);

  const isSoftwareGl = detectSoftwareWebGL();
  const options = new xb.Options();

  options.enableVR();
  options.enableSimulator = false;
  options.antialias = !isSoftwareGl;
  options.reticles.enabled = true;
  options.xrButton.enabled = false;
  options.xrButton.alwaysAutostartSimulator = false;
  options.simulator.instructions.enabled = false;
  options.simulator.instructions.showAutomatically = false;
  options.simulator.simulatorSettingsPanel.enabled = false;
  options.simulator.handPosePanel.enabled = false;
  options.simulator.geminiLivePanel.enabled = false;
  options.setAppTitle('ClutchCraft XR');
  options.setAppDescription(
    'Realistic manual transmission driving simulator with VR clutch bite-point lessons, haptics, wheel support, and driving analytics.'
  );

  xb.add(new DrivingSimApp(isSoftwareGl, openingSplash));
  void xb.init(options).catch((error: unknown) => {
    // Do not leave a rejected initialization promise unhandled or show a
    // permanently animated loading screen with no explanation.
    console.error('[ClutchCraft XR] Application initialization failed:', error);
    openingSplash.setProgress(
      1,
      'Unable to start ClutchCraft XR. Check your connection and refresh the page.'
    );
  });
});
