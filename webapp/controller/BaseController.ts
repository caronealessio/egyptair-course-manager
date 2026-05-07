import ResourceBundle from "sap/base/i18n/ResourceBundle";
import Router from "sap/m/routing/Router";
import Table from "sap/m/Table";
import Controller from "sap/ui/core/mvc/Controller";
import UIComponent from "sap/ui/core/UIComponent";
import ResourceModel from "sap/ui/model/resource/ResourceModel";
import Model from "sap/ui/model/Model";
import ODataModel from "sap/ui/model/odata/v2/ODataModel";
import ODataListBinding from "sap/ui/model/odata/v2/ODataListBinding";
import Filter from "sap/ui/model/Filter";

/** @namespace egyptaircoursemanager.controller */
export default abstract class BaseController extends Controller {
  /**
   * Ritorna il router dell'applicazione.
   * @returns {Router} L'istanza del router
   */
  public getRouter(): Router {
    return (this.getOwnerComponent() as UIComponent).getRouter() as Router;
  }

  /**
   * Metodo per la navigazione verso una specifica route.
   * @param {string} sName Nome della route
   * @param {object} [oParameters] Parametri della route
   * @param {boolean} [bReplace] Se true, sostituisce l'ultima voce nella cronologia del browser
   */
  public navTo(sName: string, oParameters?: object, bReplace?: boolean): void {
    this.getRouter().navTo(sName, oParameters, bReplace ?? false);
  }

  /**
   * Recupera un modello dalla View o dal Componente.
   * @param {string} [sName] Nome del modello (opzionale per il modello di default)
   * @returns {Model|undefined} L'istanza del modello cercato
   */
  public getModel(sName?: string): Model | undefined {
    return this.getView()?.getModel(sName) ?? this.getOwnerComponent()?.getModel(sName);
  }

  /**
   * Imposta un modello sulla View.
   * @param {Model} oModel Il modello da impostare
   * @param {string} [sName] Nome del modello
   * @returns {Model|undefined} Il modello appena impostato
   */
  public setModel(oModel: Model, sName?: string): Model | undefined {
    this.getView()?.setModel(oModel, sName);
    return this.getModel(sName);
  }

  /**
   * Recupera il ResourceBundle del modello i18n.
   * Gestisce il caso in cui il bundle sia caricato in modo asincrono eseguendo un cast.
   * @returns {ResourceBundle | undefined} Il bundle delle risorse
   */
  public getResourceBundle(): ResourceBundle | undefined {
    const oResourceModel = this.getOwnerComponent()?.getModel("i18n") as ResourceModel;
    return oResourceModel?.getResourceBundle() as ResourceBundle;
  }

  /**
   * Recupera un testo dal file i18n tramite la chiave.
   * @param {string} sKey Chiave del testo nel file .properties
   * @param {any[]} [aArgs] Argomenti per i segnaposto (es. {0})
   * @returns {string} Il testo tradotto o la chiave stessa se non trovato
   */
  public getText(sKey: string, aArgs?: unknown[]): string {
    const oBundle = this.getResourceBundle();
    return oBundle?.getText(sKey, aArgs) ?? sKey;
  }

  /**
   * Imposta o rimuove lo stato "occupato" (loader) sulla View corrente.
   * @param {boolean} bBusy Stato busy
   */
  public setBusy(bBusy: boolean): void {
    this.getView()?.setBusy(bBusy);
  }

  public getListBinding(sId: string): ODataListBinding {
    return (this.byId(sId) as Table).getBinding("items") as ODataListBinding;
  }

  /**
   * Esegue una richiesta di tipo `read` per recuperare un insieme di entità dal modello OData.
   * @param {string} sPath - Il percorso dell'EntitySet (es. "/EntitySet").
   * @param {object} [mParameters={}] - Parametri opzionali.
   * @param {Filter[]} [mParameters.filters=[]] - Filtri da applicare.
   * @param {object} [mParameters.urlParameters={}] - Parametri URL aggiuntivi.
   * @param {number} [mParameters.top=0] - Numero di record da recuperare (0 = nessun limite).
   * @param {number} [mParameters.skip=0] - Numero di record da saltare.
   * @param {string} [mParameters.sort=""] - Ordinamento ($orderby).
   * @param {string} [mParameters.expand=""] - Parametri di espansione ($expand).
   * @param {string} [mParameters.model] - Nome del modello OData da utilizzare.
   * @returns {Promise<{ data: object[]; response: object; count: number }>}
   */
  public async getEntitySet(
    sPath: string,
    {
      filters = [] as Filter[],
      urlParameters = {} as Record<string, string>,
      top = 0,
      skip = 0,
      sort = "",
      expand = "",
      model = undefined as string | undefined
    } = {}
  ): Promise<{ data: object[]; response: object; count: number }> {
    try {
      const oDataModel = this.getModel(model) as ODataModel;

      const oUrlParametersMerge: Record<string, string> = {
        ...(top > 0 && { $top: String(top) }),
        ...(skip > 0 && { $skip: String(skip) }),
        $inlinecount: "allpages",
        ...(sort && { $orderby: sort }),
        ...(expand && { $expand: expand }),
        ...urlParameters
      };

      const { data, response } = await new Promise<{ data: { results: object[]; __count: string }; response: object }>(
        (resolve, reject) => {
          oDataModel.read(sPath, {
            filters,
            urlParameters: oUrlParametersMerge,
            success: (data: { results: object[]; __count: string }, response: object) => resolve({ data, response }),
            error: reject
          });
        }
      );

      return {
        data: data?.results ?? [],
        response,
        count: parseInt(data?.__count, 10) || 0
      };
    } catch (error: unknown) {
      throw new Error((error as { message?: string })?.message ?? String(error));
    }
  }

  /**
   * Esegue una richiesta di tipo `read` per recuperare una singola entità dal modello OData.
   * @param {string} sPath - Il percorso dell'entità (es. "/EntitySet").
   * @param {object} [oKey] - Oggetto chiave dell'entità (es. { ID: 1 }).
   * @param {object} [mParameters={}] - Parametri opzionali.
   * @param {object} [mParameters.urlParameters={}] - Parametri URL aggiuntivi.
   * @param {string} [mParameters.expand=""] - Parametri di espansione ($expand).
   * @param {string} [mParameters.model] - Nome del modello OData da utilizzare.
   * @returns {Promise<{ data: object; response: object }>}
   */
  public async getEntity(
    sPath: string,
    oKey?: Record<string, string>,
    { urlParameters = {} as Record<string, string>, expand = "", model = undefined as string | undefined } = {}
  ): Promise<{ data: object; response: object }> {
    try {
      const oDataModel = this.getModel(model) as ODataModel;
      const sKey = oKey ? oDataModel.createKey(sPath, oKey) : sPath;

      const oUrlParametersMerge: Record<string, string> = {
        ...(expand && { $expand: expand }),
        ...urlParameters
      };

      const { data, response } = await new Promise<{ data: object; response: object }>((resolve, reject) => {
        oDataModel.read(sKey, {
          urlParameters: oUrlParametersMerge,
          success: (data: object, response: object) => resolve({ data, response }),
          error: reject
        });
      });

      return { data, response };
    } catch (error: any) {
      throw new Error(error?.message ?? String(error));
    }
  }

  /**
   * Esegue una richiesta di tipo `update` su un endpoint OData.
   * @param {string} sPath - Percorso dell'entità OData (es. "/EntitySet").
   * @param {object} oKey - Oggetto chiave dell'entità (es. { ID: "123" }).
   * @param {object} oData - Dati aggiornati da inviare al backend.
   * @param {object} [mParameters={}] - Parametri opzionali.
   * @param {object} [mParameters.urlParameters={}] - Parametri URL aggiuntivi.
   * @param {boolean} [mParameters.callGetEntity=true] - Se true, rilegge l'entità dopo l'update.
   * @param {string} [mParameters.model] - Nome del modello OData da utilizzare.
   * @returns {Promise<{ data: object; response: object }>}
   */
  public async updateEntity(
    sPath: string,
    oKey: Record<string, string>,
    oData: object,
    { urlParameters = {} as Record<string, string>, callGetEntity = true, model = undefined as string | undefined } = {}
  ): Promise<{ data: object; response: object }> {
    try {
      const oDataModel = this.getModel(model) as ODataModel;
      const sKey = oDataModel.createKey(sPath, oKey);

      const result = await new Promise<{ data: object; response: object }>((resolve, reject) => {
        oDataModel.update(sKey, oData, {
          urlParameters,
          success: async (data: object, response: object) => {
            try {
              if (callGetEntity) {
                const read = await this.getEntity(sPath, oKey);
                resolve({ data: read.data, response });
              } else {
                resolve({ data, response });
              }
            } catch (err) {
              reject(err);
            }
          },
          error: reject
        });
      });

      return result;
    } catch (error: any) {
      throw new Error(error?.message ?? String(error));
    }
  }
}
