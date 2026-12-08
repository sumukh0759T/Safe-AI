import type { Device, Quality, Scenario } from './domain';
export function deviceQuality(device: Device, scenario: Scenario): Quality {
  if (!device.enabled || device.location === 'Suite 02' || scenario === 'Gateway disconnection')
    return 'offline';
  if (scenario === 'Sensor failure' && [1, 5].includes(device.module)) return 'invalid';
  return 'valid';
}
