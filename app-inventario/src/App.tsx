import { useEffect, useState, type FormEvent } from "react";
import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import type { Producto } from "./types/producto";
import {
  crearProducto,
  actualizarProducto,
  eliminarProducto,
  suscribirProductosTiempoReal,
  consultarTecnologiaConStock,
  obtenerPaginaSiguiente,
  obtenerPaginaAnterior
} from "./services/productoService";

export function App() {
  const [nombre, setNombre] = useState("");
  const [categoria, setCategoria] = useState("Tecnología");
  const [precio, setPrecio] = useState("0");
  const [stock, setStock] = useState("0");
  const [proveedorNombre, setProveedorNombre] = useState("");
  const [proveedorCiudad, setProveedorCiudad] = useState("");

  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [filtroErrorMsg, setFiltroErrorMsg] = useState("");

  const [productosTiempoReal, setProductosTiempoReal] = useState<Producto[]>([]);
  const [productosFiltrados, setProductosFiltrados] = useState<Producto[]>([]);
  const [mostrarFiltro, setMostrarFiltro] = useState(false);

  const [paginaItems, setPaginaItems] = useState<Producto[]>([]);
  const [cursorPrimero, setCursorPrimero] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [cursorUltimo, setCursorUltimo] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [historialPrimeros, setHistorialPrimeros] = useState<QueryDocumentSnapshot<DocumentData>[]>([]);
  const [numeroPagina, setNumeroPagina] = useState(1);
  const [hayMasPaginas, setHayMasPaginas] = useState(false);

  useEffect(() => {
    const unsubscribe = suscribirProductosTiempoReal(
      (lista) => setProductosTiempoReal(lista),
      (err) => setErrorMsg("Error en tiempo real: " + err.message)
    );
    return () => unsubscribe();
  }, []);

  const cargarPaginaInicial = async () => {
    try {
      setErrorMsg("");
      const res = await obtenerPaginaSiguiente(null, 5);
      setPaginaItems(res.productos);
      setCursorPrimero(res.primero);
      setCursorUltimo(res.ultimo);
      setHistorialPrimeros([]);
      setNumeroPagina(1);
      if (res.ultimo) {
        const extra = await obtenerPaginaSiguiente(res.ultimo, 1);
        setHayMasPaginas(extra.productos.length > 0);
      } else {
        setHayMasPaginas(false);
      }
    } catch (err) {
      setErrorMsg("Error al cargar página: " + (err as Error).message);
    }
  };

  useEffect(() => {
    cargarPaginaInicial();
  }, []);

  const limpiarFormulario = () => {
    setNombre("");
    setCategoria("Tecnología");
    setPrecio("0");
    setStock("0");
    setProveedorNombre("");
    setProveedorCiudad("");
    setEditandoId(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setMensaje("");

    const precioNum = Number(precio);
    const stockNum = Number(stock);

    if (!nombre.trim()) {
      setErrorMsg("El nombre es obligatorio.");
      return;
    }
    if (Number.isNaN(precioNum) || precioNum < 0) {
      setErrorMsg("El precio no puede ser negativo.");
      return;
    }
    if (Number.isNaN(stockNum) || stockNum < 0) {
      setErrorMsg("El stock no puede ser negativo.");
      return;
    }

    try {
      if (editandoId) {
        await actualizarProducto(editandoId, {
          nombre,
          categoria,
          precio: precioNum,
          stock: stockNum
        });
        setMensaje("Producto actualizado.");
      } else {
        await crearProducto({
          nombre,
          categoria,
          precio: precioNum,
          stock: stockNum,
          proveedor:
            proveedorNombre.trim() || proveedorCiudad.trim()
              ? { nombre: proveedorNombre, ciudad: proveedorCiudad }
              : undefined
        });
        setMensaje("Producto creado.");
      }
      limpiarFormulario();
      await cargarPaginaInicial();
      if (mostrarFiltro) {
        await handleFiltrarTecnologia();
      }
    } catch (err) {
      setErrorMsg("Error al guardar: " + (err as Error).message);
    }
  };

  const iniciarEdicion = (prod: Producto) => {
    setEditandoId(prod.id ?? null);
    setNombre(prod.nombre);
    setCategoria(prod.categoria);
    setPrecio(String(prod.precio));
    setStock(String(prod.stock));
    setProveedorNombre(prod.proveedor?.nombre ?? "");
    setProveedorCiudad(prod.proveedor?.ciudad ?? "");
    setMensaje("");
    setErrorMsg("");
  };

  const handleEliminar = async (id?: string) => {
    if (!id) return;
    setErrorMsg("");
    setMensaje("");
    try {
      await eliminarProducto(id);
      setMensaje("Producto eliminado.");
      if (editandoId === id) limpiarFormulario();
      await cargarPaginaInicial();
      if (mostrarFiltro) await handleFiltrarTecnologia();
    } catch (err) {
      setErrorMsg("Error al eliminar: " + (err as Error).message);
    }
  };

  const handleFiltrarTecnologia = async () => {
    setFiltroErrorMsg("");
    try {
      const resultados = await consultarTecnologiaConStock();
      setProductosFiltrados(resultados);
      setMostrarFiltro(true);
    } catch (err) {
      const msg = (err as Error).message;
      console.error("Error al filtrar en Firestore:", err);
      setMostrarFiltro(true);
      setProductosFiltrados([]);
      setFiltroErrorMsg(
        "Firestore devolvió un error (posible índice compuesto faltante): " + msg
      );
    }
  };

  const handleSiguientePagina = async () => {
    if (!cursorUltimo) return;
    setErrorMsg("");
    try {
      const res = await obtenerPaginaSiguiente(cursorUltimo, 5);
      if (res.productos.length === 0) {
        setHayMasPaginas(false);
        return;
      }
      if (cursorPrimero) {
        setHistorialPrimeros((prev) => [...prev, cursorPrimero]);
      }
      setPaginaItems(res.productos);
      setCursorPrimero(res.primero);
      setCursorUltimo(res.ultimo);
      setNumeroPagina((prev) => prev + 1);
      if (res.ultimo) {
        const extra = await obtenerPaginaSiguiente(res.ultimo, 1);
        setHayMasPaginas(extra.productos.length > 0);
      } else {
        setHayMasPaginas(false);
      }
    } catch (err) {
      setErrorMsg("Error al avanzar página: " + (err as Error).message);
    }
  };

  const handleAnteriorPagina = async () => {
    if (!cursorPrimero || historialPrimeros.length === 0) return;
    setErrorMsg("");
    try {
      const res = await obtenerPaginaAnterior(cursorPrimero, 5);
      if (res.productos.length === 0) return;
      setPaginaItems(res.productos);
      setCursorPrimero(res.primero);
      setCursorUltimo(res.ultimo);
      setHistorialPrimeros((prev) => prev.slice(0, -1));
      setNumeroPagina((prev) => Math.max(1, prev - 1));
      setHayMasPaginas(true);
    } catch (err) {
      setErrorMsg("Error al retroceder página: " + (err as Error).message);
    }
  };

  return (
    <div style={{ maxWidth: 960, margin: "24px auto", padding: 16, fontFamily: "sans-serif" }}>
      <h1>Inventario Firestore</h1>

      {mensaje && <p style={{ color: "green", fontWeight: "bold" }}>{mensaje}</p>}
      {errorMsg && <p style={{ color: "crimson", fontWeight: "bold" }}>{errorMsg}</p>}

      <section style={{ border: "1px solid #ccc", padding: 16, marginBottom: 20 }}>
        <h2>{editandoId ? "Editar Producto" : "Nuevo Producto"}</h2>
        <form onSubmit={handleSubmit} style={{ display: "grid", gap: 8, maxWidth: 440 }}>
          <label>
            Nombre:
            <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} style={{ width: "100%" }} />
          </label>
          <label>
            Categoría:
            <input type="text" value={categoria} onChange={(e) => setCategoria(e.target.value)} style={{ width: "100%" }} />
          </label>
          <label>
            Precio:
            <input type="number" step="0.01" value={precio} onChange={(e) => setPrecio(e.target.value)} style={{ width: "100%" }} />
          </label>
          <label>
            Stock:
            <input type="number" value={stock} onChange={(e) => setStock(e.target.value)} style={{ width: "100%" }} />
          </label>
          {!editandoId && (
            <>
              <label>
                Proveedor Nombre:
                <input type="text" value={proveedorNombre} onChange={(e) => setProveedorNombre(e.target.value)} style={{ width: "100%" }} />
              </label>
              <label>
                Proveedor Ciudad:
                <input type="text" value={proveedorCiudad} onChange={(e) => setProveedorCiudad(e.target.value)} style={{ width: "100%" }} />
              </label>
            </>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit">{editandoId ? "Actualizar" : "Guardar"}</button>
            {editandoId && (
              <button type="button" onClick={limpiarFormulario}>
                Cancelar
              </button>
            )}
          </div>
        </form>
      </section>

      <section style={{ border: "1px solid #ccc", padding: 16, marginBottom: 20 }}>
        <h2>Listado en Tiempo Real</h2>
        <table border={1} cellPadding={6} cellSpacing={0} style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Categoría</th>
              <th>Precio</th>
              <th>Stock</th>
              <th>Proveedor</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {productosTiempoReal.map((p) => (
              <tr key={p.id}>
                <td>{p.nombre}</td>
                <td>{p.categoria}</td>
                <td>{p.precio}</td>
                <td>{p.stock}</td>
                <td>{p.proveedor ? `${p.proveedor.nombre} (${p.proveedor.ciudad})` : "-"}</td>
                <td>
                  <button type="button" onClick={() => iniciarEdicion(p)}>Editar</button>{" "}
                  <button type="button" onClick={() => handleEliminar(p.id)}>Eliminar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section style={{ border: "1px solid #ccc", padding: 16, marginBottom: 20 }}>
        <h2>Tecnología con Stock &gt; 0</h2>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" onClick={handleFiltrarTecnologia}>Filtrar</button>
          {mostrarFiltro && (
            <button type="button" onClick={() => setMostrarFiltro(false)}>Ocultar</button>
          )}
        </div>
        {filtroErrorMsg && (
          <p style={{ color: "crimson", fontWeight: "bold", marginTop: 10 }}>{filtroErrorMsg}</p>
        )}
        {mostrarFiltro && (
          <table border={1} cellPadding={6} cellSpacing={0} style={{ width: "100%", borderCollapse: "collapse", marginTop: 10 }}>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Categoría</th>
                <th>Precio</th>
                <th>Stock</th>
              </tr>
            </thead>
            <tbody>
              {productosFiltrados.map((p) => (
                <tr key={p.id}>
                  <td>{p.nombre}</td>
                  <td>{p.categoria}</td>
                  <td>{p.precio}</td>
                  <td>{p.stock}</td>
                </tr>
              ))}
              {productosFiltrados.length === 0 && !filtroErrorMsg && (
                <tr>
                  <td colSpan={4}>Sin resultados que cumplan el filtro.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </section>

      <section style={{ border: "1px solid #ccc", padding: 16 }}>
        <h2>Paginación (5 por página) — Página {numeroPagina}</h2>
        <table border={1} cellPadding={6} cellSpacing={0} style={{ width: "100%", borderCollapse: "collapse", marginBottom: 10 }}>
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Categoría</th>
              <th>Precio</th>
              <th>Stock</th>
            </tr>
          </thead>
          <tbody>
            {paginaItems.map((p) => (
              <tr key={p.id}>
                <td>{p.nombre}</td>
                <td>{p.categoria}</td>
                <td>{p.precio}</td>
                <td>{p.stock}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" onClick={handleAnteriorPagina} disabled={numeroPagina <= 1 || historialPrimeros.length === 0}>
            Anterior
          </button>
          <button type="button" onClick={handleSiguientePagina} disabled={!hayMasPaginas}>
            Siguiente
          </button>
        </div>
      </section>
    </div>
  );
}

export default App;