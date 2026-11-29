export interface Proveedor {
    id: string;
    ciudad: string;
}

export interface Producto {
  id?: string;
  nombre: string;
  categoria: string;
  precio: number;
  stock: number;
  proveedor?: Proveedor;
}