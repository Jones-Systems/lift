// The credit that must stay with the figure, read from the file that carries it. Apart from the 3D code, so the still version shows it too.
import header from '../../../../assets/figure/anatomy.json';

export const CREDIT = { anatomy: header.attribution, changes: header.modified, body: header.body } as const;
