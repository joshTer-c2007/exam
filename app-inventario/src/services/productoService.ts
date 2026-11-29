import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  endBefore,
  limitToLast,
  getDocs,
  onSnapshot,
  QueryDocumentSnapshot
} from "firebase/firestore";
import type { DocumentData, Unsubscribe } from "firebase/firestore";
import { db } from "../firebase";
import type { Producto } from "../types/producto";

const productosRef = collection(db, "productos");

export async function crearProducto(producto: Producto): Promise<string> {
  const payload: Record<string, unknown> = {
    nombre: producto.nombre.trim(),
    categoria: producto.categoria.trim(),
    precio: Number(producto.precio),
    stock: Number(producto.stock)
  };

  if (
    producto.proveedor &&
    producto.proveedor.nombre.trim() &&
    producto.proveedor.ciudad.trim()
  ) {
    payload.proveedor = {
      nombre: producto.proveedor.nombre.trim(),
      ciudad: producto.proveedor.ciudad.trim()
    };
  }

  const docRef = await addDoc(productosRef, payload);
  return docRef.id;
}

export async function actualizarProducto(
  id: string,
  datos: Partial<Producto>
): Promise<void> {
  const docRef = doc(db, "productos", id);
  const payload: Record<string, unknown> = {};

  if (datos.nombre !== undefined) payload.nombre = datos.nombre.trim();
  if (datos.categoria !== undefined) payload.categoria = datos.categoria.trim();
  if (datos.precio !== undefined) payload.precio = Number(datos.precio);
  if (datos.stock !== undefined) payload.stock = Number(datos.stock);

  await updateDoc(docRef, payload);
}

export async function eliminarProducto(id: string): Promise<void> {
  const docRef = doc(db, "productos", id);
  await deleteDoc(docRef);
}

export function suscribirProductosTiempoReal(
  onData: (productos: Producto[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(productosRef, orderBy("nombre", "asc"));
  return onSnapshot(
    q,
    (snapshot) => {
      const lista: Producto[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Producto, "id">)
      }));
      onData(lista);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export async function consultarTecnologiaConStock(): Promise<Producto[]> {
  const q = query(
    productosRef,
    where("categoria", "==", "Tecnología"),
    where("stock", ">", 0),
    orderBy("stock", "asc")
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<Producto, "id">)
  }));
}

export interface PaginaProductosResult {
  productos: Producto[];
  primero: QueryDocumentSnapshot<DocumentData> | null;
  ultimo: QueryDocumentSnapshot<DocumentData> | null;
}

export async function obtenerPaginaSiguiente(
  cursorActual: QueryDocumentSnapshot<DocumentData> | null,
  tamanoPagina = 5
): Promise<PaginaProductosResult> {
  const q = cursorActual
    ? query(
        productosRef,
        orderBy("nombre", "asc"),
        startAfter(cursorActual),
        limit(tamanoPagina)
      )
    : query(productosRef, orderBy("nombre", "asc"), limit(tamanoPagina));

  const snapshot = await getDocs(q);
  return {
    productos: snapshot.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Producto, "id">)
    })),
    primero: snapshot.docs[0] ?? null,
    ultimo: snapshot.docs[snapshot.docs.length - 1] ?? null
  };
}

export async function obtenerPaginaAnterior(
  cursorPrimeroActual: QueryDocumentSnapshot<DocumentData>,
  tamanoPagina = 5
): Promise<PaginaProductosResult> {
  const q = query(
    productosRef,
    orderBy("nombre", "asc"),
    endBefore(cursorPrimeroActual),
    limitToLast(tamanoPagina)
  );

  const snapshot = await getDocs(q);
  return {
    productos: snapshot.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Producto, "id">)
    })),
    primero: snapshot.docs[0] ?? null,
    ultimo: snapshot.docs[snapshot.docs.length - 1] ?? null
  };
}