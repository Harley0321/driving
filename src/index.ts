import * as xb from 'xrblocks';
import {DrivingSimApp} from './DrivingSimApp';
import {detectSoftwareWebGL} from './world/materials';

document.addEventListener('DOMContentLoaded', () => {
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

  xb.add(new DrivingSimApp(isSoftwareGl));
  void xb.init(options);
});
