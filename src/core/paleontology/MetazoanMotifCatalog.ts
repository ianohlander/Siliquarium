/**
 * Siliquarium Paleontology Subsystem
 * MetazoanMotifCatalog: Systems-biology motif definitions for multicellular nerve-net,
 * developmental morphogen, contractile myocyte, multi-organelle, and neuromotor lineages.
 */

import type { MotifType, IMotifDefinition } from './NetworkMotif.js';

export const METAZOAN_MOTIF_DEFINITIONS: ReadonlyMap<string, IMotifDefinition> = new Map([
  [
    'DIRECTIONAL_NERVE_NET',
    {
      type: 'DIRECTIONAL_NERVE_NET' as MotifType,
      name: 'Directional Bioelectric Nerve Net (Synaptic Relay)',
      biologicalCognate: 'Cnidarian Diffuse Nerve Net & Directed Action-Potential Relay',
      naturalFunction: 'Couples directional synaptic pulse emitters (SYNAPSE_PULSE) and voltage receptors (PORIN_SYNAPSE_RX) across polarized neighbor bridges.',
      citation: 'Ramón y Cajal, S. (1899). Histologie du Système Nerveux. / Bosch, T. C. G., et al. (2017). Dev. Biol. 432(1).',
      signature: 'SYNAPSE_PULSE + PORIN_SYNAPSE_RX: 1-tick polarized bioelectric propagation across syncytial bridges.'
    }
  ],
  [
    'MORPHOGEN_PATTERNED_BODY',
    {
      type: 'MORPHOGEN_PATTERNED_BODY' as MotifType,
      name: 'Developmental Morphogen Gradient & Positional Operons',
      biologicalCognate: 'Turing-Wolpert Morphogen Field & Hox Positional Differentiation',
      naturalFunction: 'Secretes a diffusible chemical morphogen that gates downstream M_3 regulatory operons by local concentration threshold.',
      citation: 'Turing, A. M. (1952). Phil. Trans. R. Soc. B 237. / Lewis, E. B. (1978). Nature 276, 565-570.',
      signature: 'SECRETION_MORPHOGEN + Regulated M_3 Operon: Concentration-dependent positional gene switching.'
    }
  ],
  [
    'CONTRACTILE_MYOCYTE_MOTILITY',
    {
      type: 'CONTRACTILE_MYOCYTE_MOTILITY' as MotifType,
      name: 'Contractile Myocyte Fiber (Active Mechanical Locomotion)',
      biologicalCognate: 'Actin-Myosin Contractile Epitheliomuscular Cell',
      naturalFunction: 'Converts stored battery energy into local mechanical translocation along the internal polarity axis, emitting detectable acoustic ripples.',
      citation: 'Huxley, H., & Hanson, J. (1954). Nature 173, 973-976.',
      signature: 'ACTUATOR_CONTRACTILE: Costly (3T) mechanical translocation step with strict First-Law heat conservation.'
    }
  ],
  [
    'MULTI_ORGANELLE_POWERHOUSE',
    {
      type: 'MULTI_ORGANELLE_POWERHOUSE' as MotifType,
      name: 'Multi-Organelle Bioenergetic Powerhouse (Lane-Martin Scaling)',
      biologicalCognate: 'Multi-Mitochondrial Eukaryotic Bioenergetics',
      naturalFunction: 'Maintains multiple autonomous organelle cassettes (>= 2), scaling energy storage capacity to fund high-gate regulatory circuits.',
      citation: 'Lane, N., & Martin, W. (2010). Nature 467, 929-934.',
      signature: 'organelleCount >= 2: Expanded capacitance (+40T/organelle) with linear per-organelle maintenance tax.'
    }
  ],
  [
    'COORDINATED_NEUROMOTOR_CRAWLER',
    {
      type: 'COORDINATED_NEUROMOTOR_CRAWLER' as MotifType,
      name: 'Coordinated Neuromotor Crawler (Sensory-Synaptic-Contractile)',
      biologicalCognate: 'Acoelomorph / Primitive Bilaterian Neuromuscular Coupling',
      naturalFunction: 'Integrates intercellular synaptic signaling with local contractile myocyte actuation inside a single regulatory circuit.',
      citation: 'Brenner, S. (1974). Genetics 77(1), 71-94. / Arendt, D. (2008). Nat. Rev. Genet. 9, 868-882.',
      signature: 'ACTUATOR_CONTRACTILE + (SYNAPSE_PULSE | PORIN_SYNAPSE_RX): Gated sensorimotor crawling.'
    }
  ]
]);
